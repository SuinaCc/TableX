import {
  AlertCircle,
  Boxes,
  CheckCircle2,
  ChevronDown,
  Globe2,
  Loader2,
  PlugZap,
  Plus,
  ShieldAlert,
  X,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { agents, participantIds } from '../data/cast'
import { t } from '../i18n/zh'
import { isTauriRuntime } from '../services/platform'
import {
  allowsKeyless,
  closeWebChatWindow,
  customPreset,
  openWebChatWindow,
  presetById,
  presetForConfig,
  presetSupportsWebChat,
  probeWebChat,
  providerPresets,
  testConnection,
  webChatStatus,
  CUSTOM_PRESET_ID,
} from '../services/providers'
import type {
  ModelEntry,
  Protocol,
} from '../services/providers/types'
import { useAppStore } from '../stores/useAppStore'
import { useProviderStore } from '../stores/useProviderStore'
import type { AgentId } from '../types'
import { Avatar } from './Avatar'
import { Switch } from './Switch'

type Draft = {
  id: string
  agent: AgentId | null
  apiKey: string
  model: string
  baseUrl: string
  preset: string
  protocol: Protocol
  extraModels: string[]
  mode: 'api' | 'web'
}
type Editing = { kind: 'new' | 'model'; id: string }
type Feedback = { tone: 'ok' | 'error' | 'pending'; text: string }

const PROTOCOL_OPTIONS: Array<{ value: Protocol; label: string }> = [
  { value: 'openai', label: 'OpenAI 兼容' },
  { value: 'anthropic', label: 'Anthropic' },
  { value: 'gemini', label: 'Gemini' },
]

function newEntryId(): string {
  const cryptoObject = globalThis.crypto
  if (cryptoObject && typeof cryptoObject.randomUUID === 'function') {
    return `m-${cryptoObject.randomUUID()}`
  }
  return `m-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
}

function freshDraft(): Draft {
  const preset = presetById('deepseek') ?? providerPresets[0]
  return {
    id: newEntryId(),
    agent: null,
    apiKey: '',
    model: preset.models[0] ?? '',
    baseUrl: preset.baseUrl,
    preset: preset.id,
    protocol: preset.protocol,
    extraModels: [],
    mode: 'api',
  }
}

function savedKeyHint(entry: ModelEntry | undefined): string {
  if (!entry) return ''
  if (entry.keyHint) return `••••${entry.keyHint}`
  if (!entry.apiKey) return ''
  const key = entry.apiKey.trim()
  return key.length > 4 ? `••••${key.slice(-4)}` : '••••'
}

function entryConfigured(entry: ModelEntry): boolean {
  if (
    entry.agent &&
    presetSupportsWebChat(entry.agent, entry.preset) &&
    entry.mode === 'web'
  ) {
    return isTauriRuntime()
  }
  if (!entry.model.trim() || !entry.baseUrl.trim()) return false
  if (allowsKeyless(entry)) return true
  return Boolean(entry.apiKey.trim() || entry.hasKey)
}

export function ProviderSettings() {
  const models = useProviderStore((state) => state.models)
  const addModelEntry = useProviderStore((state) => state.addModelEntry)
  const updateModel = useProviderStore((state) => state.updateModel)
  const assignModel = useProviderStore((state) => state.assignModel)
  const removeModelEntry = useProviderStore((state) => state.removeModel)
  const saveModelKey = useProviderStore((state) => state.saveModelKey)
  const clearModelKey = useProviderStore((state) => state.clearModelKey)
  const showToast = useAppStore((state) => state.showToast)
  const desktop = isTauriRuntime()

  const [editing, setEditing] = useState<Editing | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [feedback, setFeedback] = useState<Partial<Record<string, Feedback>>>({})
  const [testing, setTesting] = useState<string | null>(null)
  const [armedDelete, setArmedDelete] = useState<string | null>(null)
  const [probing, setProbing] = useState<AgentId | null>(null)
  const [webOpen, setWebOpen] = useState<Partial<Record<AgentId, boolean>>>({})
  const [probeNote, setProbeNote] = useState<Partial<Record<AgentId, string>>>({})
  const presetSelect = useRef<HTMLSelectElement | null>(null)

  const editingEntry =
    editing?.kind === 'model'
      ? models.find((entry) => entry.id === editing.id)
      : undefined
  const draftPreset = draft
    ? (presetById(draft.preset) ?? customPreset(draft.protocol))
    : null
  const presetChanged = Boolean(
    editingEntry &&
      draft &&
      presetForConfig(editingEntry).id !== draft.preset,
  )
  const savedKey = Boolean(
    editingEntry &&
      !presetChanged &&
      (editingEntry.apiKey.trim() || editingEntry.hasKey),
  )
  const webReady = Boolean(
    draft?.agent && presetSupportsWebChat(draft.agent, draft.preset),
  )

  useEffect(() => {
    if (editing?.kind !== 'new') return
    const frame = requestAnimationFrame(() => presetSelect.current?.focus())
    return () => cancelAnimationFrame(frame)
  }, [editing])

  useEffect(() => {
    if (!desktop) return
    let cancelled = false
    const refresh = async (): Promise<void> => {
      const entries = await Promise.all(
        participantIds.map(async (id) => {
          try {
            const status = await webChatStatus(id)
            return [id, status.open] as const
          } catch {
            return [id, false] as const
          }
        }),
      )
      if (cancelled) return
      setWebOpen((current) => {
        const next = Object.fromEntries(entries) as Partial<
          Record<AgentId, boolean>
        >
        const same = participantIds.every(
          (id) => Boolean(current[id]) === Boolean(next[id]),
        )
        return same ? current : next
      })
    }
    void refresh()
    const timer = window.setInterval(() => void refresh(), 2000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [desktop])

  const closeEditor = (): void => {
    setEditing(null)
    setDraft(null)
    setArmedDelete(null)
  }

  const openEntry = (entry: ModelEntry): void => {
    if (editing?.kind === 'model' && editing.id === entry.id) {
      closeEditor()
      return
    }
    const preset = presetForConfig(entry)
    setEditing({ kind: 'model', id: entry.id })
    setDraft({
      id: entry.id,
      agent: entry.agent,
      apiKey: '',
      model: entry.model,
      baseUrl: entry.baseUrl,
      preset: preset.id,
      protocol: entry.protocol ?? preset.protocol,
      extraModels: [...(entry.extraModels ?? [])],
      mode: entry.mode === 'web' ? 'web' : 'api',
    })
    setArmedDelete(null)
    setFeedback((current) => ({ ...current, [entry.id]: undefined }))
  }

  const openNew = (): void => {
    if (models.length >= 50) {
      showToast(t('providers.limit'))
      return
    }
    const next = freshDraft()
    setEditing({ kind: 'new', id: next.id })
    setDraft(next)
    setArmedDelete(null)
  }

  const patchDraft = (patch: Partial<Draft>): void => {
    setDraft((current) => (current ? { ...current, ...patch } : current))
  }

  const choosePreset = (presetId: string): void => {
    const preset = presetById(presetId)
    if (!preset) return
    setDraft((current) => {
      if (!current) return current
      const custom = preset.id === CUSTOM_PRESET_ID
      return {
        ...current,
        preset: preset.id,
        protocol: custom ? current.protocol : preset.protocol,
        baseUrl: custom ? current.baseUrl : preset.baseUrl,
        model: custom ? current.model : (preset.models[0] ?? ''),
        extraModels: [],
        mode: presetSupportsWebChat(current.agent, preset.id)
          ? current.mode
          : 'api',
      }
    })
  }

  const chooseAgent = (value: string): void => {
    const agent = value === '' ? null : (value as AgentId)
    setDraft((current) => {
      if (!current) return current
      return {
        ...current,
        agent,
        mode: presetSupportsWebChat(agent, current.preset)
          ? current.mode
          : 'api',
      }
    })
  }

  const addCandidate = (): void => {
    setDraft((current) => {
      if (!current) return current
      const model = current.model.trim()
      if (!model) return current
      const preset = presetById(current.preset) ?? customPreset(current.protocol)
      if (preset.models.includes(model) || current.extraModels.includes(model)) {
        return { ...current, model }
      }
      return { ...current, model, extraModels: [...current.extraModels, model] }
    })
  }

  const removeCandidate = (model: string): void => {
    setDraft((current) =>
      current
        ? {
            ...current,
            extraModels: current.extraModels.filter((item) => item !== model),
          }
        : current,
    )
  }

  const resolveTarget = (): {
    preset: ReturnType<typeof customPreset>
    model: string
    baseUrl: string
  } | null => {
    if (!draft) return null
    const preset = presetById(draft.preset) ?? customPreset(draft.protocol)
    return {
      preset,
      model: draft.model.trim() || preset.models[0] || '',
      baseUrl: draft.baseUrl.trim() || preset.baseUrl,
    }
  }

  const setNote = (id: string, note: Feedback | undefined): void => {
    setFeedback((current) => ({ ...current, [id]: note }))
  }

  const save = async (): Promise<void> => {
    if (!draft || !editing) return
    const target = resolveTarget()
    if (!target) return
    const currentPresetChanged = Boolean(
      editingEntry && presetForConfig(editingEntry).id !== draft.preset,
    )
    const currentSavedKey = Boolean(
      editingEntry &&
        !currentPresetChanged &&
        (editingEntry.apiKey.trim() || editingEntry.hasKey),
    )
    if (!target.model || !target.baseUrl) {
      setNote(draft.id, {
        tone: 'error',
        text: t('providers.targetRequired'),
      })
      return
    }

    const typedKey = draft.apiKey.trim()
    const nextKey =
      typedKey ||
      (!desktop && !currentPresetChanged ? (editingEntry?.apiKey.trim() ?? '') : '')
    const keyless = allowsKeyless({
      preset: draft.preset,
      baseUrl: target.baseUrl,
    })
    if (!nextKey && !currentSavedKey && !keyless) {
      setNote(draft.id, { tone: 'error', text: t('providers.required') })
      return
    }

    const webReadyHere = Boolean(
      draft.agent && presetSupportsWebChat(draft.agent, draft.preset),
    )
    const mode = webReadyHere && draft.mode === 'web' ? 'web' : 'api'
    const extraModels = [...new Set(draft.extraModels.map((item) => item.trim()))]
      .filter(Boolean)
      .slice(0, 50)
    const keepKey = currentSavedKey && !nextKey
    const fields = {
      apiKey: desktop ? '' : nextKey,
      model: target.model,
      baseUrl: target.baseUrl,
      preset: draft.preset,
      protocol: draft.protocol,
      extraModels,
      mode,
      hasKey: keepKey ? editingEntry?.hasKey : false,
      keyHint: keepKey ? editingEntry?.keyHint : undefined,
    } as const

    try {
      if (editing.kind === 'new') {
        addModelEntry({
          id: draft.id,
          agent: draft.agent,
          ...fields,
        })
        setEditing({ kind: 'model', id: draft.id })
      } else {
        updateModel(editing.id, fields)
      }
      if (nextKey) await saveModelKey(draft.id, nextKey)
      if (draft.agent) assignModel(draft.id, draft.agent)

      setDraft({
        ...draft,
        apiKey: '',
        model: target.model,
        baseUrl: target.baseUrl,
        extraModels,
        mode,
      })
      setNote(draft.id, { tone: 'ok', text: t('providers.savedHint') })
      showToast(t('providers.savedToast'))
    } catch (error) {
      setNote(draft.id, {
        tone: 'error',
        text: error instanceof Error ? error.message : String(error),
      })
    }
  }

  const test = async (): Promise<void> => {
    if (!draft) return
    const target = resolveTarget()
    if (!target) return
    setTesting(draft.id)
    setNote(draft.id, { tone: 'pending', text: t('providers.testing') })
    const browserKey =
      !desktop && !presetChanged ? (editingEntry?.apiKey.trim() ?? '') : ''
    const result = await testConnection(draft.id, {
      apiKey: draft.apiKey.trim() || browserKey,
      model: target.model,
      baseUrl: target.baseUrl,
      preset: draft.preset,
      protocol: draft.protocol,
      hasKey: savedKey,
      secretId: draft.id,
    })
    setTesting(null)
    setNote(draft.id, {
      tone: result.ok ? 'ok' : 'error',
      text: result.message,
    })
  }

  const clearKey = async (): Promise<void> => {
    if (!draft || !editing) return
    if (editing.kind === 'new') {
      patchDraft({ apiKey: '' })
      return
    }
    try {
      await clearModelKey(draft.id)
      patchDraft({ apiKey: '' })
      setNote(draft.id, { tone: 'ok', text: t('providers.removed') })
    } catch (error) {
      setNote(draft.id, {
        tone: 'error',
        text: error instanceof Error ? error.message : String(error),
      })
    }
  }

  const remove = async (): Promise<void> => {
    if (!draft || !editing || editing.kind !== 'model') return
    if (editingEntry?.agent) return
    if (armedDelete !== draft.id) {
      setArmedDelete(draft.id)
      return
    }
    try {
      const removed = await removeModelEntry(draft.id)
      if (removed) {
        closeEditor()
        showToast(t('providers.deleted'))
        return
      }
      setNote(draft.id, { tone: 'error', text: t('providers.deleteHint') })
    } catch (error) {
      setNote(draft.id, {
        tone: 'error',
        text: error instanceof Error ? error.message : String(error),
      })
    }
  }

  const toggleWebWindow = async (agentId: AgentId): Promise<void> => {
    try {
      if (webOpen[agentId]) {
        await closeWebChatWindow(agentId)
        setWebOpen((current) => ({ ...current, [agentId]: false }))
      } else {
        await openWebChatWindow(agentId)
        setWebOpen((current) => ({ ...current, [agentId]: true }))
      }
    } catch (error) {
      showToast(error instanceof Error ? error.message : String(error))
    }
  }

  const probe = async (agentId: AgentId): Promise<void> => {
    setProbing(agentId)
    try {
      const result = await probeWebChat(agentId)
      setWebOpen((current) => ({ ...current, [agentId]: result.open }))
      setProbeNote((current) => ({ ...current, [agentId]: result.hint }))
      showToast(result.hint)
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error)
      setProbeNote((current) => ({ ...current, [agentId]: text }))
      showToast(text)
    } finally {
      setProbing(null)
    }
  }

  const renderEditor = () => {
    if (!draft) return null
    const selectedPreset =
      presetById(draft.preset) ?? customPreset(draft.protocol)
    const custom = draft.preset === CUSTOM_PRESET_ID
    const typedModel = draft.model.trim()
    const modelOptions = Array.from(
      new Set([...selectedPreset.models, ...draft.extraModels]),
    )
    const note = feedback[draft.id]
    const keyText = savedKey ? savedKeyHint(editingEntry) : ''
    const memberHint = draft.agent
      ? `${agents[draft.agent].name} · ${t('providers.inUse')}`
      : t('providers.memberHint')

    return (
      <div className="provider-form-inner">
        <div className="provider-field-row">
          <label className="provider-field">
            <span className="provider-field-label">
              {t('providers.preset')}
            </span>
            <select
              ref={editing?.kind === 'new' ? presetSelect : undefined}
              value={draft.preset}
              onChange={(event) => choosePreset(event.target.value)}
            >
              {providerPresets.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
            <span className="provider-field-hint">
              {selectedPreset.help}
            </span>
          </label>

          <label className="provider-field">
            <span className="provider-field-label">
              {t('providers.member')}
            </span>
            <select
              value={draft.agent ?? ''}
              onChange={(event) => chooseAgent(event.target.value)}
            >
              {editingEntry?.agent ? null : (
                <option value="">{t('providers.unassigned')}</option>
              )}
              {participantIds.map((id) => (
                <option key={id} value={id}>
                  {agents[id].name}
                </option>
              ))}
            </select>
            <span className="provider-field-hint">{memberHint}</span>
          </label>
        </div>

        {custom ? (
          <label className="provider-field">
            <span className="provider-field-label">
              {t('providers.protocol')}
            </span>
            <select
              value={draft.protocol}
              onChange={(event) =>
                patchDraft({ protocol: event.target.value as Protocol })
              }
            >
              {PROTOCOL_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        <div className="provider-field-row">
          <div className="provider-field provider-model-field">
            <div className="provider-field-head">
              <span className="provider-field-label">
                {t('providers.model')}
              </span>
              <button
                type="button"
                className="provider-add-model"
                onClick={addCandidate}
                disabled={!typedModel || modelOptions.includes(typedModel)}
                title={t('providers.addCandidate')}
              >
                <Plus size={11} />
                {t('providers.addCandidate')}
              </button>
            </div>
            <input
              type="text"
              list={`provider-models-${draft.id}`}
              value={draft.model}
              placeholder={selectedPreset.models[0] ?? t('providers.modelId')}
              aria-label={t('providers.modelId')}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => patchDraft({ model: event.target.value })}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  addCandidate()
                }
              }}
            />
            <datalist id={`provider-models-${draft.id}`}>
              {modelOptions.map((model) => (
                <option key={model} value={model} />
              ))}
            </datalist>
            {modelOptions.length > 0 ? (
              <div className="provider-model-chips">
                {modelOptions.map((model) => {
                  const extra = draft.extraModels.includes(model)
                  const active = typedModel === model
                  return (
                    <span
                      key={model}
                      className={`provider-model-chip ${active ? 'is-active' : ''}`}
                    >
                      <button
                        type="button"
                        className="provider-model-pick"
                        onClick={() => patchDraft({ model })}
                        title={model}
                      >
                        {model}
                      </button>
                      {extra ? (
                        <button
                          type="button"
                          className="provider-model-drop"
                          onClick={() => removeCandidate(model)}
                          aria-label={`${t('providers.removeModel')} ${model}`}
                          title={t('providers.removeModel')}
                        >
                          <X size={9} />
                        </button>
                      ) : null}
                    </span>
                  )
                })}
              </div>
            ) : null}
            <span className="provider-field-hint">
              {t('providers.modelHint')}
            </span>
          </div>
          <label className="provider-field">
            <span className="provider-field-label">
              {t('providers.baseUrl')}
            </span>
            <input
              type="text"
              value={draft.baseUrl}
              placeholder={selectedPreset.baseUrl}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => patchDraft({ baseUrl: event.target.value })}
            />
            <span className="provider-field-hint">
              {t('providers.baseHint')}
            </span>
          </label>
        </div>

        <label className="provider-field">
          <span className="provider-field-label">
            {t('providers.apiKey')}
            {savedKey ? (
              <em>
                {desktop ? t('providers.keyStored') : t('providers.keySaved')}{' '}
                {keyText}
              </em>
            ) : null}
          </span>
          <input
            type="password"
            value={draft.apiKey}
            placeholder={
              savedKey
                ? t('providers.keepKey')
                : selectedPreset.keyPlaceholder
            }
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => patchDraft({ apiKey: event.target.value })}
          />
          {allowsKeyless({
            preset: draft.preset,
            baseUrl: draft.baseUrl,
          }) ? (
            <span className="provider-field-hint">
              {t('providers.keyOptional')}
            </span>
          ) : null}
        </label>

        {webReady && draft.agent ? (
          <div className="provider-webchat">
            <div className="provider-webchat-head">
              <span className="provider-field-label">
                <Globe2 size={11} />
                {t('settings.webMode')}
              </span>
              <Switch
                checked={draft.mode === 'web'}
                disabled={!desktop}
                onChange={(checked) =>
                  patchDraft({ mode: checked ? 'web' : 'api' })
                }
                label={`${agents[draft.agent].name} ${t('settings.webMode')}`}
              />
            </div>
            <div className="provider-webchat-row">
              <button
                type="button"
                className="webchat-open"
                disabled={!desktop || probing === draft.agent}
                onClick={() => void probe(draft.agent as AgentId)}
                title={t('settings.webProbe')}
              >
                {probing === draft.agent
                  ? t('settings.webProbing')
                  : t('settings.webProbe')}
              </button>
              <button
                type="button"
                className="webchat-open"
                disabled={!desktop}
                onClick={() => void toggleWebWindow(draft.agent as AgentId)}
              >
                {webOpen[draft.agent]
                  ? t('settings.webClose')
                  : t('settings.webOpen')}
              </button>
              <span className="provider-field-hint">
                {desktop
                  ? t('settings.webModeHint')
                  : t('settings.webModeDesktop')}
              </span>
            </div>
            {probeNote[draft.agent] ? (
              <div className="provider-field-hint">
                {probeNote[draft.agent]}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="provider-form-actions">
          <button
            type="button"
            className="btn btn-primary provider-save"
            onClick={() => void save()}
          >
            {t('providers.save')}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => void test()}
            disabled={testing === draft.id}
          >
            {testing === draft.id ? (
              <Loader2 size={13} className="spin" />
            ) : (
              <PlugZap size={13} />
            )}
            {testing === draft.id
              ? t('providers.testing')
              : t('providers.test')}
          </button>
          <button
            type="button"
            className="btn btn-ghost provider-remove"
            onClick={() => void clearKey()}
            disabled={!savedKey && !draft.apiKey.trim()}
          >
            {t('providers.remove')}
          </button>
          {editing?.kind === 'model' ? (
            <button
              type="button"
              className={`btn btn-ghost provider-delete ${
                armedDelete === draft.id ? 'is-armed' : ''
              }`}
              onClick={() => void remove()}
              disabled={Boolean(editingEntry?.agent)}
              title={
                editingEntry?.agent
                  ? t('providers.deleteHint')
                  : t('providers.deleteModel')
              }
            >
              {armedDelete === draft.id
                ? t('providers.deleteConfirm')
                : t('providers.deleteModel')}
            </button>
          ) : (
            <button type="button" className="btn btn-ghost" onClick={closeEditor}>
              {t('common.cancel')}
            </button>
          )}
        </div>

        {note ? (
          <div className={`provider-feedback is-${note.tone}`} role="status">
            {note.tone === 'ok' ? (
              <CheckCircle2 size={12} />
            ) : note.tone === 'error' ? (
              <AlertCircle size={12} />
            ) : (
              <Loader2 size={12} className="spin" />
            )}
            <span>{note.text}</span>
          </div>
        ) : null}
      </div>
    )
  }

  return (
    <div className="provider-settings">
      <div className="provider-note">
        <ShieldAlert size={12} />
        <span>{desktop ? t('providers.noteDesktop') : t('providers.note')}</span>
      </div>

      <div className="provider-toolbar">
        <span className="provider-toolbar-count">
          {models.length} {t('providers.modelCount')}
        </span>
        <button
          type="button"
          className="btn provider-add-entry"
          onClick={openNew}
          disabled={models.length >= 50 || editing?.kind === 'new'}
          title={t('providers.addModel')}
        >
          <Plus size={13} />
          {t('providers.addModel')}
        </button>
      </div>

      <div className="provider-list">
        {editing?.kind === 'new' && draft ? (
          <div className="provider-card is-open">
            <div className="provider-head provider-head-static">
              <span className="provider-mark" aria-hidden="true">
                <Plus size={14} />
              </span>
              <span className="provider-head-copy">
                <span className="provider-name">
                  {t('providers.newModel')}
                  <span className="provider-vendor">
                    {draftPreset?.label}
                  </span>
                </span>
                <span className="provider-model-line">
                  {draft.model || t('providers.modelId')}
                </span>
              </span>
              <span className="provider-status">
                <span className="provider-status-dot" />
                {t('providers.unconfigured')}
              </span>
            </div>
            <div className="provider-form">{renderEditor()}</div>
          </div>
        ) : null}

        {models.map((entry) => {
          const isEditing =
            editing?.kind === 'model' && editing.id === entry.id
          const entryPreset = presetForConfig(entry)
          const webActive = Boolean(
            entry.agent &&
              presetSupportsWebChat(entry.agent, entry.preset) &&
              entry.mode === 'web',
          )
          const connected = entryConfigured(entry)
          const statusText = !entry.agent
            ? t('providers.unassigned')
            : webActive
              ? t('private.webBadge')
              : connected
                ? t('providers.connected')
                : t('providers.unconfigured')

          return (
            <div
              key={entry.id}
              className={`provider-card ${isEditing ? 'is-open' : ''}`}
            >
              <button
                type="button"
                className="provider-head"
                aria-expanded={isEditing}
                onClick={() => openEntry(entry)}
              >
                {entry.agent ? (
                  <Avatar author={entry.agent} size="sm" />
                ) : (
                  <span className="provider-mark" aria-hidden="true">
                    <Boxes size={14} />
                  </span>
                )}
                <span className="provider-head-copy">
                  <span className="provider-name">
                    {entry.model || entryPreset.label}
                    <span className="provider-vendor">{entryPreset.label}</span>
                  </span>
                  <span className="provider-model-line">
                    {entry.agent
                      ? `${agents[entry.agent].name} · ${t('providers.inUse')}`
                      : t('providers.unassignedHint')}
                  </span>
                </span>
                <span
                  className={`provider-status ${
                    connected || webActive ? 'is-on' : ''
                  }`}
                  title={entryPreset.help}
                >
                  <span className="provider-status-dot" />
                  {statusText}
                </span>
                <ChevronDown
                  size={14}
                  className={`provider-chevron ${isEditing ? 'is-open' : ''}`}
                />
              </button>

              <AnimatePresence initial={false}>
                {isEditing && draft ? (
                  <motion.div
                    className="provider-form"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
                  >
                    {renderEditor()}
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          )
        })}
      </div>
    </div>
  )
}
