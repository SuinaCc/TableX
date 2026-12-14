/** Wire protocol used to talk to the endpoint. */
export type Protocol = 'anthropic' | 'openai' | 'gemini'

export type ProviderConfig = {
  apiKey: string
  model: string
  baseUrl: string
  /** Provider preset id from `presets.ts`, e.g. `deepseek` or `custom`. */
  preset?: string
  /** Defaults to the preset's protocol; editable for custom endpoints. */
  protocol?: Protocol
  /** Extra model ids added from the settings page, on top of the preset list. */
  extraModels?: string[]
  /** `web` routes through the provider's logged-in web chat instead of its API. */
  mode?: 'api' | 'web'
  /** Logged-in web chat URL used when `mode` is `web`. */
  webUrl?: string
  /** Desktop mode only: the key lives in the OS credential vault. */
  hasKey?: boolean
  /** Desktop mode only: masked tail of the vaulted key. */
  keyHint?: string
  /** Credential-vault entry id; defaults to the member id for seeded models. */
  secretId?: string
}

/** A saved model; every entry is also a roundtable member. */
export type ModelEntry = {
  /** Stable id; also the credential-vault entry. */
  id: string
  /** Member display name shown in the sidebar and roundtable. */
  name: string
  apiKey: string
  model: string
  baseUrl: string
  preset?: string
  protocol?: Protocol
  extraModels?: string[]
  mode?: 'api' | 'web'
  webUrl?: string
  hasKey?: boolean
  keyHint?: string
}

export type ProviderConfigs = Record<string, ProviderConfig>

export type ChatTurn = {
  role: 'user' | 'assistant'
  content: string
}

export type TokenUsage = {
  inputTokens?: number
  outputTokens?: number
}

export type StreamHandlers = {
  onDelta: (text: string) => void
  /** Full-text replacement, used by transports that cannot stream deltas. */
  onReplace?: (text: string) => void
  onUsage?: (usage: TokenUsage) => void
}

export type StreamRequest = {
  config: ProviderConfig
  system: string
  messages: ChatTurn[]
  signal: AbortSignal
  handlers: StreamHandlers
  maxTokens?: number
}

export class ProviderError extends Error {
  status?: number

  constructor(message: string, status?: number) {
    super(message)
    this.name = 'ProviderError'
    this.status = status
  }
}
