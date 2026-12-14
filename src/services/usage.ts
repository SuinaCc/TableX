import type { AgentId } from '../types'
import { isTauriRuntime } from './platform'

export type UsageSource = 'private' | 'room'

export type UsageRecord = {
  agent: AgentId
  model: string
  inputTokens: number
  outputTokens: number
  source: UsageSource
  createdAt: string
}

export type UsageBucket = {
  agent: AgentId
  model: string
  inputTokens: number
  outputTokens: number
  requests: number
}

export type UsageSummary = {
  month: UsageBucket[]
  today: UsageBucket[]
}

export type ModelPrice = {
  /** USD per million input tokens. */
  input: number
  /** USD per million output tokens. */
  output: number
}

const STORAGE_KEY = 'tablex.usage.v1'
const AGENTS: AgentId[] = ['claude', 'gpt', 'gemini']

/** Approximate USD → CNY rate used for the local estimate. */
export const USD_TO_CNY = 7.2

/** Soft monthly ceiling used only to draw the sidebar usage bar. */
export const MONTHLY_BUDGET_CNY = 50

/**
 * Published list prices, USD per million tokens. Unknown models fall back to
 * the provider default so the ledger always shows an estimate, never NaN.
 */
const PRICES: Record<string, ModelPrice> = {
  'claude-opus-5-5': { input: 4, output: 20 },
  'claude-opus-5': { input: 5, output: 25 },
  'claude-fable-5-2': { input: 8, output: 40 },
  'claude-fable-5': { input: 10, output: 50 },
  'claude-sonnet-5-5': { input: 2, output: 10 },
  'claude-sonnet-5': { input: 3, output: 15 },
  'claude-sonnet-4-5': { input: 3, output: 15 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5 },
  'gpt-4.1': { input: 2, output: 8 },
  'gpt-4.1-mini': { input: 0.4, output: 1.6 },
  'gpt-4.1-nano': { input: 0.1, output: 0.4 },
  'gpt-4o': { input: 2.5, output: 10 },
  'gpt-4o-mini': { input: 0.15, output: 0.6 },
  o3: { input: 2, output: 8 },
  'o4-mini': { input: 1.1, output: 4.4 },
  'gpt-oss-120b': { input: 0.15, output: 0.6 },
  'gemini-2.5-pro': { input: 1.25, output: 10 },
  'gemini-2.5-flash': { input: 0.3, output: 2.5 },
  'gemini-2.5-flash-lite': { input: 0.1, output: 0.4 },
  'gemini-2.0-flash': { input: 0.1, output: 0.4 },
  'deepseek-chat': { input: 0.27, output: 1.1 },
  'deepseek-reasoner': { input: 0.55, output: 2.19 },
  'qwen-max': { input: 1.6, output: 6.4 },
  'qwen-plus': { input: 0.4, output: 1.2 },
  'qwen-turbo': { input: 0.05, output: 0.2 },
  'qwen-long': { input: 0.07, output: 0.28 },
  'glm-4.5': { input: 0.6, output: 2.2 },
  'glm-4.5-air': { input: 0.2, output: 1.1 },
  'glm-4.5-flash': { input: 0.05, output: 0.2 },
  'kimi-k2-0905-preview': { input: 0.6, output: 2.5 },
  'moonshot-v1-8k': { input: 1.7, output: 1.7 },
  'moonshot-v1-32k': { input: 3.3, output: 3.3 },
  'moonshot-v1-128k': { input: 8.3, output: 8.3 },
  'minimax-m2': { input: 0.3, output: 1.2 },
  'minimax-m1': { input: 0.4, output: 2.2 },
  'minimax-text-01': { input: 0.2, output: 1.1 },
  'doubao-seed-1-6': { input: 0.15, output: 0.4 },
  'doubao-1-5-pro': { input: 0.15, output: 0.4 },
  'baichuan4': { input: 1.4, output: 1.4 },
  'baichuan3-turbo': { input: 0.2, output: 0.2 },
  'yi-lightning': { input: 0.14, output: 0.14 },
  'yi-large': { input: 3, output: 3 },
  'llama-3.3-70b': { input: 0.59, output: 0.79 },
  'llama-3.1-8b': { input: 0.05, output: 0.08 },
  'mistral-large': { input: 2, output: 6 },
  'mistral-small': { input: 0.1, output: 0.3 },
  codestral: { input: 0.3, output: 0.9 },
  ministral: { input: 0.1, output: 0.1 },
  'grok-4': { input: 3, output: 15 },
  'grok-3': { input: 3, output: 15 },
  'grok-3-mini': { input: 0.3, output: 0.5 },
  // Family fallbacks for aggregated or newly released model ids.
  deepseek: { input: 0.3, output: 1.2 },
  qwen: { input: 0.4, output: 1.2 },
  glm: { input: 0.6, output: 2.2 },
  kimi: { input: 0.6, output: 2.5 },
  minimax: { input: 0.3, output: 1.2 },
  doubao: { input: 0.15, output: 0.4 },
  baichuan: { input: 1.4, output: 1.4 },
  'yi-': { input: 0.2, output: 0.2 },
  llama: { input: 0.5, output: 0.8 },
  mistral: { input: 1, output: 3 },
  mixtral: { input: 0.7, output: 0.7 },
  grok: { input: 3, output: 15 },
  gemini: { input: 1.25, output: 10 },
  claude: { input: 3, output: 15 },
  gpt: { input: 2, output: 8 },
}

const FALLBACK_PRICES: Record<AgentId, ModelPrice> = {
  claude: PRICES['claude-opus-5-5'],
  gpt: PRICES['gpt-4.1'],
  gemini: PRICES['gemini-2.5-pro'],
}

function isAgent(value: unknown): value is AgentId {
  return typeof value === 'string' && (AGENTS as string[]).includes(value)
}

function isRecord(value: unknown): value is UsageRecord {
  if (!value || typeof value !== 'object') return false
  const record = value as Partial<UsageRecord>
  return (
    isAgent(record.agent) &&
    typeof record.model === 'string' &&
    typeof record.inputTokens === 'number' &&
    typeof record.outputTokens === 'number' &&
    (record.source === 'private' || record.source === 'room') &&
    typeof record.createdAt === 'string'
  )
}

export function priceFor(agent: AgentId, model: string): ModelPrice {
  const key = model.trim().toLowerCase()
  if (key in PRICES) return PRICES[key]
  const contained = Object.keys(PRICES)
    .sort((a, b) => b.length - a.length)
    .find((candidate) => key.includes(candidate))
  if (contained) return PRICES[contained]
  return FALLBACK_PRICES[agent]
}

export function bucketCostCny(bucket: UsageBucket): number {
  const price = priceFor(bucket.agent, bucket.model)
  return (
    ((bucket.inputTokens * price.input + bucket.outputTokens * price.output) /
      1_000_000) *
    USD_TO_CNY
  )
}

export function costCnyFor(
  agent: AgentId,
  model: string,
  inputTokens: number,
  outputTokens: number,
): number {
  const price = priceFor(agent, model)
  return (
    ((Math.max(0, inputTokens) * price.input +
      Math.max(0, outputTokens) * price.output) /
      1_000_000) *
    USD_TO_CNY
  )
}

export function totalCostCny(buckets: UsageBucket[]): number {
  return buckets.reduce((sum, bucket) => sum + bucketCostCny(bucket), 0)
}

export function totalRequests(buckets: UsageBucket[]): number {
  return buckets.reduce((sum, bucket) => sum + bucket.requests, 0)
}

export function totalTokens(buckets: UsageBucket[]): number {
  return buckets.reduce(
    (sum, bucket) => sum + bucket.inputTokens + bucket.outputTokens,
    0,
  )
}

export function modelCount(buckets: UsageBucket[]): number {
  return new Set(buckets.map((bucket) => bucket.model)).size
}

export function usageWindows(now = new Date()): {
  monthSince: string
  daySince: string
} {
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return {
    monthSince: monthStart.toISOString(),
    daySince: dayStart.toISOString(),
  }
}

export function summarizeRecords(
  records: UsageRecord[],
  since: string,
): UsageBucket[] {
  const grouped = new Map<string, UsageBucket>()
  for (const record of records) {
    if (record.createdAt < since) continue
    const key = `${record.agent}\u0000${record.model}`
    const bucket = grouped.get(key)
    if (bucket) {
      bucket.inputTokens += record.inputTokens
      bucket.outputTokens += record.outputTokens
      bucket.requests += 1
    } else {
      grouped.set(key, {
        agent: record.agent,
        model: record.model,
        inputTokens: record.inputTokens,
        outputTokens: record.outputTokens,
        requests: 1,
      })
    }
  }
  return [...grouped.values()].sort(
    (a, b) =>
      b.inputTokens + b.outputTokens - (a.inputTokens + a.outputTokens),
  )
}

function readBrowserRecords(): UsageRecord[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isRecord)
  } catch {
    return []
  }
}

function writeBrowserRecords(records: UsageRecord[]): void {
  if (typeof window === 'undefined') return
  try {
    // Keep the local ledger bounded; a year of heavy chat still fits.
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records.slice(-5000)))
  } catch {
    // Usage accounting is best-effort in the browser build.
  }
}

/** Load month-to-date and today's buckets, from SQLite or localStorage. */
export async function loadUsageSummary(
  now = new Date(),
): Promise<UsageSummary> {
  const { monthSince, daySince } = usageWindows(now)
  if (!isTauriRuntime()) {
    const records = readBrowserRecords()
    return {
      month: summarizeRecords(records, monthSince),
      today: summarizeRecords(records, daySince),
    }
  }

  const { invoke } = await import('@tauri-apps/api/core')
  return invoke<UsageSummary>('usage_summary', { monthSince, daySince })
}

/** Append one completed request to the usage ledger. */
export async function recordUsage(
  record: Omit<UsageRecord, 'createdAt'>,
  now = new Date(),
): Promise<void> {
  const event: UsageRecord = {
    ...record,
    inputTokens: Math.max(0, Math.round(record.inputTokens)),
    outputTokens: Math.max(0, Math.round(record.outputTokens)),
    createdAt: now.toISOString(),
  }
  if (!isTauriRuntime()) {
    writeBrowserRecords([...readBrowserRecords(), event])
    return
  }

  const { invoke } = await import('@tauri-apps/api/core')
  await invoke('record_usage', { event })
}
