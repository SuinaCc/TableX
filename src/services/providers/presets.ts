import type { AgentId } from '../../types'
import type { Protocol } from './types'

export type ProviderPreset = {
  id: string
  /** Display name shown in the provider picker. */
  label: string
  protocol: Protocol
  baseUrl: string
  keyPlaceholder: string
  /** One-line guidance, kept terse. */
  help: string
  /** Suggested model ids; the input stays free-form. */
  models: string[]
  /** Default logged-in web chat URL, when the vendor has one. */
  webUrl?: string
  /** Local or self-hosted endpoints that work without an API key. */
  optionalKey?: boolean
}

export const CUSTOM_PRESET_ID = 'custom'

export const providerPresets: ProviderPreset[] = [
  {
    id: 'anthropic',
    label: 'Anthropic',
    protocol: 'anthropic',
    baseUrl: 'https://api.anthropic.com',
    webUrl: 'https://claude.ai/new',
    keyPlaceholder: 'sk-ant-…',
    help: 'Claude 官方 API',
    models: [
      'claude-opus-5-5',
      'claude-sonnet-5-5',
      'claude-haiku-5-5',
      'claude-fable-5-2',
      'claude-sonnet-4-5',
    ],
  },
  {
    id: 'openai',
    label: 'OpenAI',
    protocol: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    webUrl: 'https://chatgpt.com/',
    keyPlaceholder: 'sk-…',
    help: 'OpenAI 官方 API',
    models: [
      'gpt-6.3-astra',
      'gpt-6.2-astra',
      'gpt-6.2-sol',
      'gpt-5.5',
      'gpt-5.5-pro',
      'gpt-5.4-mini',
    ],
  },
  {
    id: 'google',
    label: 'Google Gemini',
    protocol: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    webUrl: 'https://gemini.google.com/app',
    keyPlaceholder: 'AIza…',
    help: 'Google AI Studio',
    models: [
      'gemini-4-carbon',
      'gemini-4-neon',
      'gemini-4-hydrogen',
      'gemini-3.8-flash',
      'gemini-3.5-flash-lite',
    ],
  },
  {
    id: 'deepseek',
    label: 'DeepSeek',
    protocol: 'openai',
    baseUrl: 'https://api.deepseek.com/v1',
    webUrl: 'https://chat.deepseek.com/',
    keyPlaceholder: 'sk-…',
    help: 'DeepSeek 开放平台',
    models: ['deepseek-flash', 'deepseek-v4-pro'],
  },
  {
    id: 'qwen',
    label: '通义千问',
    protocol: 'openai',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    webUrl: 'https://chat.qwen.ai/',
    keyPlaceholder: 'sk-…',
    help: '阿里云百炼 / DashScope 兼容模式',
    models: [
      'qwen3.7-max',
      'qwen3.7-plus',
      'qwen3.6-plus',
      'qwen3.6-flash',
      'qwen3.6-27b',
    ],
  },
  {
    id: 'minimax',
    label: 'MiniMax',
    protocol: 'openai',
    baseUrl: 'https://api.minimax.chat/v1',
    keyPlaceholder: 'eyJ…',
    help: 'MiniMax 开放平台',
    models: ['MiniMax-M3', 'minimax-m3.1-flash', 'MiniMax-M2'],
  },
  {
    id: 'moonshot',
    label: 'Moonshot Kimi',
    protocol: 'openai',
    baseUrl: 'https://api.moonshot.cn/v1',
    webUrl: 'https://www.kimi.com/',
    keyPlaceholder: 'sk-…',
    help: '月之暗面 Kimi 开放平台',
    models: ['kimi-k2.5', 'kimi-k2.7-code', 'kimi-k2-0905-preview'],
  },
  {
    id: 'zhipu',
    label: '智谱 GLM',
    protocol: 'openai',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    webUrl: 'https://chatglm.cn/',
    keyPlaceholder: '…',
    help: '智谱 BigModel 开放平台',
    models: ['glm-5.4', 'glm-5.3', 'glm-5.3-flash', 'glm-5-turbo'],
  },
  {
    id: 'doubao',
    label: '火山方舟',
    protocol: 'openai',
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    webUrl: 'https://www.doubao.com/chat/',
    keyPlaceholder: '…',
    help: '火山引擎方舟，模型名可填推理接入点 ID',
    models: [
      'doubao-seed-1-6-250615',
      'doubao-1-5-pro-32k-250115',
      'doubao-seed-1-6-flash-250615',
    ],
  },
  {
    id: 'baichuan',
    label: '百川智能',
    protocol: 'openai',
    baseUrl: 'https://api.baichuan-ai.com/v1',
    keyPlaceholder: 'sk-…',
    help: '百川大模型开放平台',
    models: ['Baichuan4', 'Baichuan4-Turbo', 'Baichuan3-Turbo'],
  },
  {
    id: 'yi',
    label: '零一万物',
    protocol: 'openai',
    baseUrl: 'https://api.lingyiwanwu.com/v1',
    keyPlaceholder: '…',
    help: 'Yi 开放平台',
    models: ['yi-lightning', 'yi-large', 'yi-large-turbo', 'yi-medium'],
  },
  {
    id: 'siliconflow',
    label: 'SiliconFlow',
    protocol: 'openai',
    baseUrl: 'https://api.siliconflow.cn/v1',
    keyPlaceholder: 'sk-…',
    help: '硅基流动聚合平台',
    models: [
      'deepseek-ai/DeepSeek-V3',
      'deepseek-ai/DeepSeek-R1',
      'Qwen/Qwen3-235B-A22B',
      'moonshotai/Kimi-K2-Instruct',
    ],
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    protocol: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1',
    webUrl: 'https://openrouter.ai/chat',
    keyPlaceholder: 'sk-or-…',
    help: 'OpenRouter 聚合平台',
    models: [
      'openai/gpt-6.3-astra',
      'anthropic/claude-sonnet-5.5',
      'google/gemini-4-carbon',
      'deepseek/deepseek-flash',
      'qwen/qwen3.7-plus',
    ],
  },
  {
    id: 'groq',
    label: 'Groq',
    protocol: 'openai',
    baseUrl: 'https://api.groq.com/openai/v1',
    keyPlaceholder: 'gsk_…',
    help: 'Groq 推理平台',
    models: [
      'llama-3.3-70b-versatile',
      'llama-3.1-8b-instant',
      'openai/gpt-oss-120b',
      'qwen/qwen3-32b',
    ],
  },
  {
    id: 'mistral',
    label: 'Mistral',
    protocol: 'openai',
    baseUrl: 'https://api.mistral.ai/v1',
    webUrl: 'https://chat.mistral.ai/chat',
    keyPlaceholder: '…',
    help: 'Mistral 官方 API',
    models: [
      'mistral-large-4',
      'mistral-small-latest',
      'codestral-latest',
      'ministral-8b-latest',
    ],
  },
  {
    id: 'xai',
    label: 'xAI Grok',
    protocol: 'openai',
    baseUrl: 'https://api.x.ai/v1',
    webUrl: 'https://grok.com/',
    keyPlaceholder: 'xai-…',
    help: 'xAI 官方 API',
    models: ['grok-4.7', 'grok-4.6', 'grok-4.5', 'grok-4.3'],
  },
  {
    id: 'ollama',
    label: 'Ollama 本地',
    protocol: 'openai',
    baseUrl: 'http://localhost:11434/v1',
    keyPlaceholder: '本地服务可留空',
    help: '本地 Ollama，密钥可留空',
    models: ['qwen2.5', 'llama3.2', 'deepseek-r1', 'gemma3'],
    optionalKey: true,
  },
  {
    id: CUSTOM_PRESET_ID,
    label: '自定义',
    protocol: 'openai',
    baseUrl: '',
    keyPlaceholder: '可留空（本地服务）',
    help: '兼容 OpenAI / Anthropic / Gemini 的自定义服务',
    models: [],
    optionalKey: true,
  },
]

const presetMap = new Map(providerPresets.map((preset) => [preset.id, preset]))

export function presetById(id: string | undefined): ProviderPreset | undefined {
  return id ? presetMap.get(id) : undefined
}

export function customPreset(protocol: Protocol = 'openai'): ProviderPreset {
  return { ...presetMap.get(CUSTOM_PRESET_ID)!, protocol }
}

export const defaultPresetIds: Record<string, string> = {
  claude: 'anthropic',
  gpt: 'openai',
  gemini: 'google',
}

export function defaultProtocolFor(agent: AgentId): Protocol {
  return presetById(defaultPresetIds[agent])?.protocol ?? 'openai'
}

/** Default logged-in web chat for a preset, if it has one. */
export function webUrlForPreset(presetId: string | undefined): string {
  return presetId ? (presetById(presetId)?.webUrl ?? '') : ''
}

/** Saved web URL first, then the preset's known chat page. */
export function resolveWebUrl(
  value: { webUrl?: string; preset?: string } | undefined,
): string {
  if (!value) return ''
  return value.webUrl?.trim() || webUrlForPreset(value.preset)
}

/** Preset shown for a stored config; legacy entries without an id fall back to custom. */
export function presetForConfig(config: {
  preset?: string
  baseUrl?: string
  protocol?: Protocol
}): ProviderPreset {
  const known = presetById(config.preset)
  if (known) return known
  const inferred = inferPresetByBaseUrl(config.baseUrl ?? '')
  if (inferred) return inferred
  return customPreset(config.protocol ?? 'openai')
}

const BASE_URL_HINTS: Array<[RegExp, string]> = [
  [/anthropic\.com/i, 'anthropic'],
  [/openai\.com/i, 'openai'],
  [/generativelanguage\.googleapis\.com/i, 'google'],
  [/api\.deepseek\.com/i, 'deepseek'],
  [/dashscope\.aliyuncs\.com/i, 'qwen'],
  [/api\.minimax\.chat/i, 'minimax'],
  [/api\.moonshot\.cn/i, 'moonshot'],
  [/open\.bigmodel\.cn/i, 'zhipu'],
  [/ark\.cn-/i, 'doubao'],
  [/api\.baichuan-ai\.com/i, 'baichuan'],
  [/api\.lingyiwanwu\.com/i, 'yi'],
  [/api\.siliconflow\.cn/i, 'siliconflow'],
  [/openrouter\.ai/i, 'openrouter'],
  [/api\.groq\.com/i, 'groq'],
  [/api\.mistral\.ai/i, 'mistral'],
  [/api\.x\.ai/i, 'xai'],
  [/(localhost|127\.0\.0\.1|0\.0\.0\.0)/i, 'ollama'],
]

export function inferPresetByBaseUrl(baseUrl: string): ProviderPreset | undefined {
  const url = baseUrl.trim()
  if (!url) return undefined
  for (const [pattern, id] of BASE_URL_HINTS) {
    if (pattern.test(url)) return presetById(id)
  }
  return undefined
}

/** Whether the endpoint can be called without an API key. */
export function allowsKeyless(config: {
  preset?: string
  baseUrl?: string
}): boolean {
  const preset = presetById(config.preset)
  if (preset?.optionalKey) return true
  return /(^https?:\/\/)(localhost|127\.0\.0\.1|0\.0\.0\.0)(:|\/|$)/i.test(
    config.baseUrl?.trim() ?? '',
  )
}
