import type { AgentMember, Persona, PersonaStorePayload, PersonaRole } from './types'
import { isPersonaId } from './types'

/** Key used by the browser localStorage seam. */
export const PERSONA_STORAGE_KEY = 'tablex.personas.v1'

/** Minimal storage seam so the same logic runs in node tests and the app. */
export interface StorageAdapter {
  read(key: string): string | null
  write(key: string, value: string): void
  remove(key: string): void
}

export function createMemoryAdapter(): StorageAdapter {
  const store = new Map<string, string>()
  return {
    read: (key) => (store.has(key) ? (store.get(key) as string) : null),
    write: (key, value) => {
      store.set(key, value)
    },
    remove: (key) => {
      store.delete(key)
    },
  }
}

/** Browser seam; returns null when localStorage is unavailable (node tests). */
export function createBrowserAdapter(): StorageAdapter | null {
  if (typeof localStorage === 'undefined') return null
  return {
    read: (key) => localStorage.getItem(key),
    write: (key, value) => localStorage.setItem(key, value),
    remove: (key) => localStorage.removeItem(key),
  }
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean)
}

function normalizeRole(value: unknown): PersonaRole {
  return value === 'host' ? 'host' : 'member'
}

function normalizePersona(raw: unknown, now: number): Persona | null {
  if (!raw || typeof raw !== 'object') return null
  const entry = raw as Partial<Persona>
  if (typeof entry.id !== 'string' || !isPersonaId(entry.id)) return null
  if (typeof entry.name !== 'string' || !entry.name.trim()) return null

  return {
    id: entry.id,
    name: entry.name.trim(),
    avatar: typeof entry.avatar === 'string' && entry.avatar.trim() ? entry.avatar.trim() : undefined,
    description: typeof entry.description === 'string' ? entry.description : '',
    background: typeof entry.background === 'string' ? entry.background : '',
    personality: stringList(entry.personality),
    expertise: stringList(entry.expertise),
    thinkingStyle: typeof entry.thinkingStyle === 'string' ? entry.thinkingStyle : '',
    communicationStyle: typeof entry.communicationStyle === 'string' ? entry.communicationStyle : '',
    behaviorRules: stringList(entry.behaviorRules),
    constraints: stringList(entry.constraints),
    systemPrompt:
      typeof entry.systemPrompt === 'string' && entry.systemPrompt.trim()
        ? entry.systemPrompt
        : undefined,
    version: typeof entry.version === 'number' && Number.isFinite(entry.version) ? entry.version : 1,
    createdAt:
      typeof entry.createdAt === 'number' && Number.isFinite(entry.createdAt) ? entry.createdAt : now,
    updatedAt:
      typeof entry.updatedAt === 'number' && Number.isFinite(entry.updatedAt) ? entry.updatedAt : now,
  }
}

function normalizeBinding(raw: unknown): AgentMember | null {
  if (!raw || typeof raw !== 'object') return null
  const entry = raw as Partial<AgentMember>
  if (typeof entry.id !== 'string' || !isPersonaId(entry.id)) return null
  if (typeof entry.personaId !== 'string' || !isPersonaId(entry.personaId)) return null
  if (typeof entry.modelId !== 'string' || !entry.modelId.trim()) return null

  return {
    id: entry.id,
    personaId: entry.personaId,
    modelId: entry.modelId,
    role: normalizeRole(entry.role),
    enabled: entry.enabled !== false,
  }
}

/** Parse persisted payload; invalid entries are dropped instead of crashing. */
export function parsePersonaPayload(raw: unknown, now = Date.now()): PersonaStorePayload {
  const empty: PersonaStorePayload = { personas: [], bindings: [] }
  if (!raw || typeof raw !== 'object') return empty
  const parsed = raw as Partial<PersonaStorePayload>
  const personas = Array.isArray(parsed.personas)
    ? parsed.personas
        .map((item) => normalizePersona(item, now))
        .filter((item): item is Persona => Boolean(item))
    : []
  const bindings = Array.isArray(parsed.bindings)
    ? parsed.bindings
        .map((item) => normalizeBinding(item))
        .filter((item): item is AgentMember => Boolean(item))
    : []
  return { personas, bindings }
}

export function serializePersonaPayload(payload: PersonaStorePayload): string {
  return JSON.stringify(payload)
}

interface SeedSpec {
  memberId: string
  personaId: string
  name: string
  role: PersonaRole
  background: string
  personality: string[]
  expertise: string[]
  thinkingStyle: string
  communicationStyle: string
}

const SEED_SPECS: SeedSpec[] = [
  {
    memberId: 'claude',
    personaId: 'persona-claude',
    name: 'Claude · 产品主持',
    role: 'host',
    background: '圆桌主持人兼产品负责人，把模糊问题收敛成清晰决策。',
    personality: ['收敛决策', '关注优先级与取舍'],
    expertise: ['产品定位', '需求梳理', '优先级排序'],
    thinkingStyle: '先澄清目标与约束，再比较各方案的收益和代价。',
    communicationStyle: '先给出推荐结论，再说明放弃了什么。',
  },
  {
    memberId: 'gpt',
    personaId: 'persona-gpt',
    name: 'GPT · 体验设计',
    role: 'member',
    background: '设计与用户体验负责人，关注交互闭环和可感知的价值。',
    personality: ['注重手感', '从使用场景挑刺'],
    expertise: ['界面设计', '信息层级', '交互流程'],
    thinkingStyle: '先还原真实使用场景，再评估方案是否顺手、闭环是否完整。',
    communicationStyle: '从具体场景出发给建议，指出问题时附可落地的改进方向。',
  },
  {
    memberId: 'gemini',
    personaId: 'persona-gemini',
    name: 'Gemini · 技术风险',
    role: 'member',
    background: '技术与风险负责人，关注成本、可靠性和实现复杂度。',
    personality: ['先问约束', '直接说明不成立之处'],
    expertise: ['技术边界', '成本与性能', '风险识别'],
    thinkingStyle: '先确认约束与边界，再判断方案可行性；对不成立的想法说明原因。',
    communicationStyle: '先讲事实和代价，再给结论。',
  },
]

/** Default personas mirror the built-in roundtable members for smooth migration. */
export function seedDefaultPayload(now = Date.now()): PersonaStorePayload {
  const personas: Persona[] = SEED_SPECS.map((spec) => ({
    id: spec.personaId,
    name: spec.name,
    description: spec.background,
    background: spec.background,
    personality: spec.personality,
    expertise: spec.expertise,
    thinkingStyle: spec.thinkingStyle,
    communicationStyle: spec.communicationStyle,
    behaviorRules: ['遇到分歧时直接说清楚理由和代价'],
    constraints: ['不声称执行了现实中并未发生的操作，不编造工具调用结果'],
    version: 1,
    createdAt: now,
    updatedAt: now,
  }))

  const bindings: AgentMember[] = SEED_SPECS.map((spec) => ({
    id: spec.memberId,
    personaId: spec.personaId,
    modelId: spec.memberId,
    role: spec.role,
    enabled: true,
  }))

  return { personas, bindings }
}
