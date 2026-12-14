import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { syncMembers, defaultMemberName } from '../data/cast'
import type { AgentId } from '../types'
import { defaultConfigs } from '../services/providers/defaults'
import {
  CUSTOM_PRESET_ID,
  defaultPresetIds,
  inferPresetByBaseUrl,
  presetById,
  resolveWebUrl,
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
  removeModel: (id: string) => Promise<boolean>
  saveModelKey: (id: string, key: string) => Promise<SecretStatus>
  clearModelKey: (id: string) => Promise<void>
  hydrateSecrets: () => Promise<void>
  refreshDefaultMembers: () => void
}

const seededIds: AgentId[] = ['claude', 'gpt', 'gemini']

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
  const fallbackUrl = defaultConfigs[agent]?.baseUrl ?? ''
  if (baseUrl.trim() && baseUrl.trim() !== fallbackUrl) return CUSTOM_PRESET_ID
  return defaultPresetIds[agent] ?? CUSTOM_PRESET_ID
}

/** Merge legacy persisted provider configs, which were keyed by member id. */
function mergeConfigs(persisted: unknown): ProviderConfigs {
  const base = cloneDefaults()
  if (!persisted || typeof persisted !== 'object') return base
  const raw = persisted as Record<string, Partial<ProviderConfig> | undefined>
  for (const agent of Object.keys(base)) {
    const entry = raw[agent]
    if (!entry || typeof entry !== 'object') continue
    const seed = base[agent]
    const baseUrl =
      typeof entry.baseUrl === 'string' ? entry.baseUrl : seed.baseUrl
    const preset = resolvePreset(agent, entry, baseUrl)
    const protocol = isProtocol(entry.protocol)
      ? entry.protocol
      : (presetById(preset)?.protocol ?? seed.protocol ?? 'openai')
    base[agent] = {
      apiKey: typeof entry.apiKey === 'string' ? entry.apiKey : seed.apiKey,
      model: typeof entry.model === 'string' ? entry.model : seed.model,
      baseUrl,
      preset,
      protocol,
      extraModels: normalizeModels(entry.extraModels),
      mode: entry.mode === 'web' ? 'web' : 'api',
      webUrl: typeof entry.webUrl === 'string' ? entry.webUrl : undefined,
    }
  }
  return base
}

function nameFor(entry: Partial<ModelEntry>): string {
  const typed = typeof entry.name === 'string' ? entry.name.trim() : ''
  if (typed) return typed
  if (typeof entry.id === 'string') {
    const builtin = defaultMemberName(entry.id)
    if (builtin) return builtin
  }
  const preset = presetById(entry.preset)
  return preset?.label || entry.model?.trim() || '成员'
}

function entryFromConfig(
  id: string,
  agent: AgentId,
  config: ProviderConfig,
): ModelEntry {
  return {
    id,
    name: defaultMemberName(agent) || nameFor({ id, preset: config.preset }),
    apiKey: config.apiKey,
    model: config.model,
    baseUrl: config.baseUrl,
    preset: config.preset ?? defaultPresetIds[agent] ?? CUSTOM_PRESET_ID,
    protocol:
      config.protocol ??
      presetById(config.preset ?? '')?.protocol ??
      'openai',
    extraModels: normalizeModels(config.extraModels),
    mode: config.mode === 'web' ? 'web' : 'api',
    webUrl: config.webUrl,
    hasKey: config.hasKey,
    keyHint: config.keyHint,
  }
}

function seedModels(configs: ProviderConfigs): ModelEntry[] {
  return seededIds.map((agent) =>
    entryFromConfig(agent, agent, configs[agent] ?? defaultConfigs[agent]),
  )
}

function normalizeEntry(raw: unknown): ModelEntry | null {
  if (!raw || typeof raw !== 'object') return null
  const entry = raw as Partial<ModelEntry> & { agent?: unknown }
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
    name: nameFor({ ...entry, id, preset }),
    apiKey: typeof entry.apiKey === 'string' ? entry.apiKey : '',
    model: typeof entry.model === 'string' ? entry.model : '',
    baseUrl: rawBaseUrl || known?.baseUrl || '',
    preset,
    protocol: isProtocol(entry.protocol)
      ? entry.protocol
      : (known?.protocol ?? 'openai'),
    extraModels: normalizeModels(entry.extraModels),
    mode: entry.mode === 'web' ? 'web' : 'api',
    webUrl:
      typeof entry.webUrl === 'string' && entry.webUrl.trim()
        ? entry.webUrl.trim()
        : undefined,
    hasKey: Boolean(entry.hasKey),
    keyHint: typeof entry.keyHint === 'string' ? entry.keyHint : undefined,
  }
}

/** Untouched built-in members follow the latest default model of their preset. */
export function refreshSeedModels(models: ModelEntry[]): ModelEntry[] {
  return models.map((entry) => {
    if (!seededIds.includes(entry.id as AgentId)) return entry
    const agent = entry.id as AgentId
    const seed = defaultConfigs[agent]
    if (!seed) return entry
    const untouched =
      entry.name === defaultMemberName(agent) &&
      entry.preset === defaultPresetIds[agent] &&
      entry.baseUrl.trim() === seed.baseUrl &&
      (entry.extraModels ?? []).length === 0 &&
      entry.mode === 'api' &&
      !entry.webUrl?.trim() &&
      !entry.apiKey.trim() &&
      !entry.hasKey &&
      !entry.keyHint
    const latest = presetById(entry.preset)?.models[0]
    if (!untouched || !latest || entry.model === latest) return entry
    return { ...entry, model: latest }
  })
}

/** Every saved model is a member; older `agent` assignments are dropped. */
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
  return models.length > 0 ? models : seedModels(fallback)
}

const SEED_REFRESH_KEY = 'tablex.providers.seed-refresh-2026-12'

function seedRefreshDue(): boolean {
  try {
    return localStorage.getItem(SEED_REFRESH_KEY) !== '1'
  } catch {
    return false
  }
}

function markSeedRefreshed(): void {
  try {
    localStorage.setItem(SEED_REFRESH_KEY, '1')
  } catch {
    // Storage can be unavailable; the seed still uses the latest defaults.
  }
}

function configFromEntry(entry: ModelEntry): ProviderConfig {
  const known = presetById(entry.preset)
  return {
    apiKey: entry.apiKey,
    model: entry.model,
    baseUrl: entry.baseUrl,
    preset: entry.preset ?? known?.id,
    protocol: entry.protocol ?? known?.protocol ?? 'openai',
    extraModels: entry.extraModels ?? [],
    mode: entry.mode === 'web' ? 'web' : 'api',
    webUrl: resolveWebUrl(entry),
    hasKey: entry.hasKey,
    keyHint: entry.keyHint,
    secretId: entry.id,
  }
}

/** Runtime configs, keyed by member id, mirror the model library. */
export function configsFromModels(models: ModelEntry[]): ProviderConfigs {
  const next: ProviderConfigs = {}
  for (const entry of models) next[entry.id] = configFromEntry(entry)
  return next
}

function entriesAfterAdd(
  models: ModelEntry[],
  entry: ModelEntry,
): ModelEntry[] {
  const next = models.filter((item) => item.id !== entry.id)
  next.unshift({ ...entry })
  return next.slice(0, 50)
}

function tailOf(key: string): string {
  return key.length > 4 ? key.slice(-4) : ''
}

function legacyStoredKey(agent: AgentId): string {
  try {
    const raw = localStorage.getItem('tablex.providers.v1')
    if (!raw) return ''
    const parsed = JSON.parse(raw) as {
      state?: { configs?: Record<string, { apiKey?: unknown } | undefined> }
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
      configs: configsFromModels(seedModels(cloneDefaults())),
      models: seedModels(cloneDefaults()),

      addModelEntry: (entry) => {
        set((state) => {
          const models = entriesAfterAdd(state.models, entry)
          syncMembers(models)
          return { models, configs: configsFromModels(models) }
        })
      },

      updateModel: (id, patch) => {
        const fields = { ...patch }
        delete fields.id
        set((state) => {
          const models = state.models.map((entry) =>
            entry.id === id
              ? {
                  ...entry,
                  ...fields,
                  id: entry.id,
                  name: (fields.name ?? entry.name).trim() || entry.name,
                }
              : entry,
          )
          syncMembers(models)
          return { models, configs: configsFromModels(models) }
        })
      },

      removeModel: async (id) => {
        if (get().models.length <= 1) return false
        if (!get().models.some((model) => model.id === id)) return false
        if (isTauriRuntime()) {
          try {
            await removeSecret(id)
          } catch {
            // Removing the member should still succeed if the vault is empty.
          }
        }
        set((state) => {
          const models = state.models.filter((model) => model.id !== id)
          syncMembers(models)
          return { models, configs: configsFromModels(models) }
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
            syncMembers(models)
            return { models, configs: configsFromModels(models) }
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
          syncMembers(models)
          return { models, configs: configsFromModels(models) }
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
          syncMembers(models)
          return { models, configs: configsFromModels(models) }
        })
      },

      refreshDefaultMembers: () => {
        if (!seedRefreshDue()) return
        const current = get().models
        const models = refreshSeedModels(current)
        const changed = models.some(
          (entry, index) => entry.model !== current[index]?.model,
        )
        if (changed) {
          syncMembers(models)
          set({ models, configs: configsFromModels(models) })
        }
        markSeedRefreshed()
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
              (seededIds.includes(id) ? legacyStoredKey(id) : '')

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
                  syncMembers(models)
                  return {
                    models,
                    configs: configsFromModels(models),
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
                syncMembers(models)
                return {
                  models,
                  configs: configsFromModels(models),
                }
              })
            } catch {
              set((state) => {
                const models = state.models.map((item) =>
                  item.id === id ? { ...item, apiKey: '' } : item,
                )
                syncMembers(models)
                return {
                  models,
                  configs: configsFromModels(models),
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
      version: 2,
      migrate: (persisted) => persisted as ProviderState,
      partialize: (state) => {
        if (!isTauriRuntime()) {
          return { models: state.models }
        }
        const models = state.models.map((entry) => ({
          ...entry,
          apiKey: '',
          hasKey: false,
          keyHint: undefined,
        }))
        return { models }
      },
      merge: (persisted, current) => {
        const state = persisted as
          | { configs?: unknown; models?: unknown }
          | undefined
        const base = mergeConfigs(state?.configs)
        const models = normalizeModelEntries(state?.models, base)
        syncMembers(models)
        return {
          ...current,
          models,
          configs: configsFromModels(models),
        }
      },
    },
  ),
)
