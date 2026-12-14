import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AgentId } from '../types'
import { defaultConfigs } from '../services/providers/defaults'
import {
  CUSTOM_PRESET_ID,
  defaultPresetIds,
  defaultProtocolFor,
  inferPresetByBaseUrl,
  presetById,
  presetSupportsWebChat,
} from '../services/providers/presets'
import type {
  ModelEntry,
  Protocol,
  ProviderConfig,
  ProviderConfigs,
} from '../services/providers/types'
import { isTauriRuntime } from '../services/platform'
import {
  removeSecret,
  saveSecret,
  secretStatus,
  type SecretStatus,
} from '../services/tauriTransport'

type ProviderState = {
  configs: ProviderConfigs
  models: ModelEntry[]
  addModelEntry: (entry: ModelEntry) => void
  updateModel: (id: string, patch: Partial<ModelEntry>) => void
  assignModel: (id: string, agent: AgentId | null) => void
  removeModel: (id: string) => Promise<boolean>
  saveModelKey: (id: string, key: string) => Promise<SecretStatus>
  clearModelKey: (id: string) => Promise<void>
  hydrateSecrets: () => Promise<void>
}

const AGENT_IDS: AgentId[] = ['claude', 'gpt', 'gemini']

function cloneDefaults(): ProviderConfigs {
  return {
    claude: { ...defaultConfigs.claude, extraModels: [] },
    gpt: { ...defaultConfigs.gpt, extraModels: [] },
    gemini: { ...defaultConfigs.gemini, extraModels: [] },
  }
}

function normalizeModels(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const models: string[] = []
  for (const item of value) {
    if (typeof item !== 'string') continue
    const model = item.trim()
    if (!model || seen.has(model)) continue
    seen.add(model)
    models.push(model)
    if (models.length >= 50) break
  }
  return models
}

function isProtocol(value: unknown): value is Protocol {
  return value === 'anthropic' || value === 'openai' || value === 'gemini'
}

function isAgent(value: unknown): value is AgentId {
  return value === 'claude' || value === 'gpt' || value === 'gemini'
}

function newModelId(): string {
  const cryptoObject = globalThis.crypto
  if (cryptoObject && typeof cryptoObject.randomUUID === 'function') {
    return `m-${cryptoObject.randomUUID()}`
  }
  return `m-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
}

function resolvePreset(
  agent: AgentId,
  entry: Partial<ProviderConfig>,
  baseUrl: string,
): string {
  if (typeof entry.preset === 'string' && presetById(entry.preset)) {
    return entry.preset
  }
  const inferred = inferPresetByBaseUrl(baseUrl)
  if (inferred) return inferred.id
  const fallbackUrl = defaultConfigs[agent].baseUrl
  if (baseUrl.trim() && baseUrl.trim() !== fallbackUrl) return CUSTOM_PRESET_ID
  return defaultPresetIds[agent]
}

function mergeConfigs(persisted: unknown): ProviderConfigs {
  const base = cloneDefaults()
  if (!persisted || typeof persisted !== 'object') return base
  const raw = persisted as Partial<Record<AgentId, Partial<ProviderConfig>>>
  for (const agent of Object.keys(base) as AgentId[]) {
    const entry = raw[agent]
    if (!entry || typeof entry !== 'object') continue
    const baseUrl =
      typeof entry.baseUrl === 'string' ? entry.baseUrl : base[agent].baseUrl
    const preset = resolvePreset(agent, entry, baseUrl)
    const protocol = isProtocol(entry.protocol)
      ? entry.protocol
      : (presetById(preset)?.protocol ?? defaultProtocolFor(agent))
    base[agent] = {
      apiKey: typeof entry.apiKey === 'string' ? entry.apiKey : base[agent].apiKey,
      model: typeof entry.model === 'string' ? entry.model : base[agent].model,
      baseUrl,
      preset,
      protocol,
      extraModels: normalizeModels(entry.extraModels),
      mode: entry.mode === 'web' ? 'web' : 'api',
    }
  }
  return base
}

function entryFromConfig(
  id: string,
  agent: AgentId,
  config: ProviderConfig,
): ModelEntry {
  return {
    id,
    agent,
    apiKey: config.apiKey,
    model: config.model,
    baseUrl: config.baseUrl,
    preset: config.preset ?? defaultPresetIds[agent],
    protocol: config.protocol ?? defaultProtocolFor(agent),
    extraModels: normalizeModels(config.extraModels),
    mode: config.mode === 'web' ? 'web' : 'api',
    hasKey: config.hasKey,
    keyHint: config.keyHint,
  }
}

function seedModels(configs: ProviderConfigs): ModelEntry[] {
  return AGENT_IDS.map((agent) => entryFromConfig(agent, agent, configs[agent]))
}

function normalizeEntry(raw: unknown): ModelEntry | null {
  if (!raw || typeof raw !== 'object') return null
  const entry = raw as Partial<ModelEntry>
  if (typeof entry.id !== 'string') return null
  const id = entry.id.trim()
  if (!/^[A-Za-z0-9-]{1,64}$/.test(id)) return null

  const rawBaseUrl =
    typeof entry.baseUrl === 'string' ? entry.baseUrl.trim() : ''
  const preset =
    typeof entry.preset === 'string' && presetById(entry.preset)
      ? entry.preset
      : (inferPresetByBaseUrl(rawBaseUrl)?.id ?? CUSTOM_PRESET_ID)
  const known = presetById(preset)

  return {
    id,
    agent: isAgent(entry.agent) ? entry.agent : null,
    apiKey: typeof entry.apiKey === 'string' ? entry.apiKey : '',
    model: typeof entry.model === 'string' ? entry.model : '',
    baseUrl: rawBaseUrl || known?.baseUrl || '',
    preset,
    protocol: isProtocol(entry.protocol)
      ? entry.protocol
      : (known?.protocol ?? 'openai'),
    extraModels: normalizeModels(entry.extraModels),
    mode: entry.mode === 'web' ? 'web' : 'api',
    hasKey: Boolean(entry.hasKey),
    keyHint: typeof entry.keyHint === 'string' ? entry.keyHint : undefined,
  }
}

/** Normalize the persisted library and guarantee one model per member. */
export function normalizeModelEntries(
  value: unknown,
  fallback: ProviderConfigs,
): ModelEntry[] {
  if (!Array.isArray(value)) return seedModels(fallback)

  const seen = new Set<string>()
  const models: ModelEntry[] = []
  for (const raw of value) {
    const entry = normalizeEntry(raw)
    if (!entry || seen.has(entry.id)) continue
    seen.add(entry.id)
    models.push(entry)
    if (models.length >= 50) break
  }
  if (models.length === 0) return seedModels(fallback)

  const claimed = new Set<AgentId>()
  for (const entry of models) {
    if (!entry.agent) continue
    if (claimed.has(entry.agent)) {
      entry.agent = null
      continue
    }
    claimed.add(entry.agent)
  }

  for (const agent of AGENT_IDS) {
    if (claimed.has(agent)) continue
    const free = models.find(
      (entry) => entry.agent === null && entry.id === agent,
    )
    if (free) {
      free.agent = agent
      claimed.add(agent)
      continue
    }
    const id = seen.has(agent) ? newModelId() : agent
    seen.add(id)
    models.push(entryFromConfig(id, agent, fallback[agent]))
    claimed.add(agent)
  }

  return models
}

function configFromEntry(entry: ModelEntry): ProviderConfig {
  const known = presetById(entry.preset)
  const web =
    presetSupportsWebChat(entry.agent, entry.preset) && entry.mode === 'web'
  return {
    apiKey: entry.apiKey,
    model: entry.model,
    baseUrl: entry.baseUrl,
    preset: entry.preset ?? known?.id,
    protocol: entry.protocol ?? known?.protocol ?? 'openai',
    extraModels: entry.extraModels ?? [],
    mode: web ? 'web' : 'api',
    hasKey: entry.hasKey,
    keyHint: entry.keyHint,
    secretId: entry.id,
  }
}

/** Runtime configs mirror the model assigned to each member. */
export function configsFromModels(
  models: ModelEntry[],
  fallback: ProviderConfigs,
): ProviderConfigs {
  const next = { ...fallback }
  for (const agent of AGENT_IDS) {
    const entry = models.find((model) => model.agent === agent)
    next[agent] = entry
      ? configFromEntry(entry)
      : { ...fallback[agent], secretId: agent }
  }
  return next
}

function entriesAfterAssign(
  models: ModelEntry[],
  id: string,
  agent: AgentId,
): ModelEntry[] {
  const next = models.map((entry) => ({ ...entry }))
  const target = next.find((entry) => entry.id === id)
  if (!target || target.agent === agent) return models

  const occupant = next.find(
    (entry) => entry.agent === agent && entry.id !== id,
  )
  const previous = target.agent
  if (occupant) occupant.agent = previous ?? null
  target.agent = agent
  return next
}

function entriesAfterAdd(
  models: ModelEntry[],
  entry: ModelEntry,
): ModelEntry[] {
  const next = models
    .filter((item) => item.id !== entry.id)
    .map((item) => ({ ...item }))
  if (entry.agent) {
    for (const item of next) {
      if (item.agent === entry.agent) item.agent = null
    }
  }
  next.unshift({ ...entry })
  return next
}

function tailOf(key: string): string {
  return key.length > 4 ? key.slice(-4) : ''
}

function legacyStoredKey(agent: AgentId): string {
  try {
    const raw = localStorage.getItem('tablex.providers.v1')
    if (!raw) return ''
    const parsed = JSON.parse(raw) as {
      state?: { configs?: Partial<Record<AgentId, { apiKey?: unknown }>> }
    }
    const key = parsed.state?.configs?.[agent]?.apiKey
    return typeof key === 'string' ? key.trim() : ''
  } catch {
    return ''
  }
}

let hydration: Promise<void> | null = null

export const useProviderStore = create<ProviderState>()(
  persist(
    (set, get) => ({
      configs: cloneDefaults(),
      models: seedModels(cloneDefaults()),

      addModelEntry: (entry) => {
        set((state) => {
          const models = entriesAfterAdd(state.models, entry)
          return { models, configs: configsFromModels(models, state.configs) }
        })
      },

      updateModel: (id, patch) => {
        const fields = { ...patch }
        delete fields.agent
        delete fields.id
        set((state) => {
          const models = state.models.map((entry) =>
            entry.id === id ? { ...entry, ...fields, id: entry.id } : entry,
          )
          return { models, configs: configsFromModels(models, state.configs) }
        })
      },

      assignModel: (id, agent) => {
        if (!agent) return
        set((state) => {
          const models = entriesAfterAssign(state.models, id, agent)
          if (models === state.models) return state
          return { models, configs: configsFromModels(models, state.configs) }
        })
      },

      removeModel: async (id) => {
        const entry = get().models.find((model) => model.id === id)
        if (!entry || entry.agent) return false
        if (isTauriRuntime()) {
          try {
            await removeSecret(id)
          } catch {
            // Removing the config should still succeed if the vault is empty.
          }
        }
        set((state) => {
          const models = state.models.filter((model) => model.id !== id)
          return { models, configs: configsFromModels(models, state.configs) }
        })
        return true
      },

      saveModelKey: async (id, key) => {
        if (!isTauriRuntime()) {
          const normalized = key.trim()
          const status: SecretStatus = {
            hasKey: Boolean(normalized),
            hint: tailOf(normalized) || null,
          }
          set((state) => {
            const models = state.models.map((entry) =>
              entry.id === id
                ? {
                    ...entry,
                    apiKey: normalized,
                    hasKey: status.hasKey,
                    keyHint: status.hint ?? undefined,
                  }
                : entry,
            )
            return { models, configs: configsFromModels(models, state.configs) }
          })
          return status
        }

        const status = await saveSecret(id, key.trim())
        set((state) => {
          const models = state.models.map((entry) =>
            entry.id === id
              ? {
                  ...entry,
                  apiKey: '',
                  hasKey: status.hasKey,
                  keyHint: status.hint ?? undefined,
                }
              : entry,
          )
          return { models, configs: configsFromModels(models, state.configs) }
        })
        return status
      },

      clearModelKey: async (id) => {
        if (isTauriRuntime()) {
          await removeSecret(id)
        }
        set((state) => {
          const models = state.models.map((entry) =>
            entry.id === id
              ? {
                  ...entry,
                  apiKey: '',
                  hasKey: false,
                  keyHint: undefined,
                }
              : entry,
          )
          return { models, configs: configsFromModels(models, state.configs) }
        })
      },

      hydrateSecrets: async () => {
        if (!isTauriRuntime()) return
        if (hydration) return hydration

        hydration = (async () => {
          const ids = get().models.map((entry) => entry.id)
          for (const id of ids) {
            const entry = get().models.find((model) => model.id === id)
            if (!entry) continue
            const legacyKey =
              entry.apiKey.trim() ||
              (isAgent(id) ? legacyStoredKey(id) : '')

            if (legacyKey) {
              try {
                const status = await saveSecret(id, legacyKey)
                set((state) => {
                  const models = state.models.map((item) =>
                    item.id === id
                      ? {
                          ...item,
                          apiKey: '',
                          hasKey: status.hasKey,
                          keyHint: status.hint ?? undefined,
                        }
                      : item,
                  )
                  return {
                    models,
                    configs: configsFromModels(models, state.configs),
                  }
                })
                continue
              } catch {
                // Fall through to the vault status check below.
              }
            }

            try {
              const status = await secretStatus(id)
              set((state) => {
                const models = state.models.map((item) =>
                  item.id === id
                    ? {
                        ...item,
                        apiKey: '',
                        hasKey: status.hasKey,
                        keyHint: status.hint ?? undefined,
                      }
                    : item,
                )
                return {
                  models,
                  configs: configsFromModels(models, state.configs),
                }
              })
            } catch {
              set((state) => {
                const models = state.models.map((item) =>
                  item.id === id ? { ...item, apiKey: '' } : item,
                )
                return {
                  models,
                  configs: configsFromModels(models, state.configs),
                }
              })
            }
          }
        })()

        return hydration
      },
    }),
    {
      name: 'tablex.providers.v1',
      version: 1,
      partialize: (state) => {
        if (!isTauriRuntime()) {
          return { configs: state.configs, models: state.models }
        }
        const configs = {} as ProviderConfigs
        for (const agent of Object.keys(state.configs) as AgentId[]) {
          const config = state.configs[agent]
          configs[agent] = {
            apiKey: '',
            model: config.model,
            baseUrl: config.baseUrl,
            preset: config.preset,
            protocol: config.protocol,
            extraModels: config.extraModels ?? [],
            mode: config.mode === 'web' ? 'web' : 'api',
            secretId: config.secretId,
          }
        }
        const models = state.models.map((entry) => ({
          ...entry,
          apiKey: '',
          hasKey: false,
          keyHint: undefined,
        }))
        return { configs, models }
      },
      merge: (persisted, current) => {
        const state = persisted as
          | { configs?: unknown; models?: unknown }
          | undefined
        const base = mergeConfigs(state?.configs)
        const models = normalizeModelEntries(state?.models, base)
        return {
          ...current,
          models,
          configs: configsFromModels(models, base),
        }
      },
    },
  ),
)
