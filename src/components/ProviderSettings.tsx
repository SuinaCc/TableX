import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Globe2,
  Loader2,
  LogIn,
  PlugZap,
  Plus,
  ShieldAlert,
  X,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { getAgent } from '../data/cast'
import { t } from '../i18n/zh'
import { isTauriRuntime } from '../services/platform'
import {
  allowsKeyless,
  closeWebChatWindow,
  customPreset,
  openWebChatWindow,
  presetById,
  presetForConfig,
  probeWebChat,
  providerPresets,
  resolveWebUrl,
  testConnection,
  webChatStatus,
  CUSTOM_PRESET_ID,
  type WebChatProbe,
} from '../services/providers'
import type { ModelEntry, Protocol } from '../services/providers/types'
import { useAppStore } from '../stores/useAppStore'
import { useProviderStore } from '../stores/useProviderStore'
import { Avatar } from './Avatar'
import { Select } from './Select'
import { Switch } from './Switch'

type Draft = {
  id: string
  name: string
  apiKey: string
  model: string
  baseUrl: string
  preset: string
  protocol: Protocol
  extraModels: string[]
  mode: 'api' | 'web'
  webUrl: string
}
type Editing = { kind: 'new' | 'model'; id: string }
type Feedback = { tone: 'ok' | 'error' | 'pending'; text: string }

const PROTOCOL_OPTIONS: Array<{ value: Protocol; label: string }> = [
  { value: 'openai', label: 'OpenAI 兼容' },
  { value: 'anthropic', label: 'Anthropic' },
  { value: 'gemini', label: 'Gemini' },
]

function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

function draftFromEntry(entry: ModelEntry): Draft {
  const preset = presetForConfig(entry)
  return {
    id: entry.id,
    name: entry.name,
    apiKey: '',
    model: entry.model,
    baseUrl: entry.baseUrl,
    preset: preset.id,
    protocol: entry.protocol ?? preset.protocol,
    extraModels: [...(entry.extraModels ?? [])],
    mode: entry.mode === 'web' ? 'web' : 'api',
    webUrl: resolveWebUrl(entry),
  }
}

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
    name: preset.label,
    apiKey: '',
    model: preset.models[0] ?? '',
    baseUrl: preset.baseUrl,
    preset: preset.id,
    protocol: preset.protocol,
    extraModels: [],
    mode: 'api',
    webUrl: preset.webUrl ?? '',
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
  if (entry.mode === 'web') {
    return isTauriRuntime() && Boolean(resolveWebUrl(entry))
  }
  if (!entry.model.trim() || !entry.baseUrl.trim()) return false
  if (allowsKeyless(entry)) return true
  return Boolean(entry.apiKey.trim() || entry.hasKey)
}

export function ProviderSettings() {
  const models = useProviderStore((state) => state.models)
  const addModelEntry = useProviderStore((state) => state.addModelEntry)
  const updateModel = useProviderStore((state) => state.updateModel)
  const removeModelEntry = useProviderStore((state) => state.removeModel)
  const saveModelKey = useProviderStore((state) => state.saveModelKey)
  const clearModelKey = useProviderStore((state) => state.clearModelKey)
  const showToast = useAppStore((state) => state.showToast)
  const settingsModelId = useAppStore((state) => state.settingsModelId)
  const clearSettingsModelId = useAppStore(
    (state) => state.clearSettingsModelId,
  )
  const desktop = isTauriRuntime()

  const [editing, setEditing] = useState<Editing | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [feedback, setFeedback] = useState<Partial<Record<string, Feedback>>>({})
  const [testing, setTesting] = useState<string | null>(null)
  const [armedDelete, setArmedDelete] = useState<string | null>(null)
  const [probing, setProbing] = useState<string | null>(null)
  const [webOpen, setWebOpen] = useState<Partial<Record<string, boolean>>>({})
  const [webProbe, setWebProbe] = useState<
    Partial<Record<string, WebChatProbe>>
  >({})
  const nameInput = useRef<HTMLInputElement | null>(null)
  const keyInput = useRef<HTMLInputElement | null>(null)

  const editingEntry =
    editing?.kind === 'model'
      ? models.find((entry) => entry.id === editing.id)
      : undefined
  const draftPreset = draft
    ? (presetById(draft.preset) ?? customPreset(draft.protocol))
    : null
  const draftId = draft?.id ?? null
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
  const siteOpen = Boolean(draftId && webOpen[draftId])
  const siteProbe = draftId ? webProbe[draftId] : undefined
  const siteReady = siteOpen && Boolean(siteProbe?.ready)

  const openEntry = (entry: ModelEntry): void => {
    if (editing?.kind === 'model' && editing.id === entry.id) {
      closeEditor()
      return
    }
    setEditing({ kind: 'model', id: entry.id })
    setDraft(draftFromEntry(entry))
    setArmedDelete(null)
    setFeedback((current) => ({ ...current, [entry.id]: undefined }))
  }

  useEffect(() => {
    if (editing?.kind !== 'new') return
    const frame = requestAnimationFrame(() => nameInput.current?.focus())
    return () => cancelAnimationFrame(frame)
  }, [editing])

  // Opened from the roundtable inspector: focus that member's card.
  useEffect(() => {
    if (!settingsModelId) return
    const entry = models.find((item) => item.id === settingsModelId)
    clearSettingsModelId()
    if (!entry) return
    openEntry(entry)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsModelId, models, clearSettingsModelId])

  useEffect(() => {
    if (editing?.kind !== 'model') return
    const frame = requestAnimationFrame(() => {
      document
        .querySelector(`.provider-card[data-model-id="${editing.id}"]`)
        ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    })
    return () => cancelAnimationFrame(frame)
  }, [editing])

  useEffect(() => {
    if (!desktop || !draftId) return
    let cancelled = false
    const refresh = async (): Promise<void> => {
      try {
        const status = await webChatStatus(draftId)
        if (cancelled) return
        setWebOpen((current) =>
          Boolean(current[draftId]) === status.open
            ? current
            : { ...current, [draftId]: status.open },
        )
      } catch {
        // The window may be closing; the next poll recovers.
      }
    }
    void refresh()
    const timer = window.setInterval(() => void refresh(), 2000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [desktop, draftId])

  useEffect(() => {
    if (!desktop || !draftId || !siteOpen) return
    let cancelled = false
    const run = async (): Promise<void> => {
      try {
        const result = await probeWebChat(draftId)
        if (cancelled) return
        setWebProbe((current) => ({ ...current, [draftId]: result }))
      } catch {
        // The window may be closing; the status poll clears the state.
      }
    }
    void run()
    const timer = window.setInterval(() => void run(), 3500)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [desktop, draftId, siteOpen])

  useEffect(() => {
    if (!draftId || siteOpen) return
    setWebProbe((current) =>
      current[draftId] ? { ...current, [draftId]: undefined } : current,
    )
  }, [draftId, siteOpen])

  const closeEditor = (): void => {
    setEditing(null)
    setDraft(null)
    setArmedDelete(null)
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
      const previousLabel = presetById(current.preset)?.label ?? ''
      const typedName = current.name.trim()
      const name =
        !typedName || typedName === previousLabel ? preset.label : current.name
      return {
        ...current,
        name,
        preset: preset.id,
        protocol: custom ? current.protocol : preset.protocol,
        baseUrl: custom ? current.baseUrl : preset.baseUrl,
        model: custom ? current.model : (preset.models[0] ?? ''),
        extraModels: [],
        mode: preset.webUrl ? current.mode : 'api',
        webUrl: preset.webUrl ?? '',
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
    const webMode = draft.mode === 'web'
    const webUrl =
      draft.webUrl.trim() || (presetById(draft.preset)?.webUrl ?? '')
    if (webMode && !webUrl) {
      setNote(draft.id, { tone: 'error', text: t('providers.webUrlRequired') })
      return
    }
    if (webUrl && !isHttpUrl(webUrl)) {
      setNote(draft.id, { tone: 'error', text: t('providers.webUrlInvalid') })
      return
    }
    if (!webMode && (!target.model || !target.baseUrl)) {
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
    if (!webMode && !nextKey && !currentSavedKey && !keyless) {
      setNote(draft.id, { tone: 'error', text: t('providers.required') })
      return
    }

    const mode = webMode ? 'web' : 'api'
    const extraModels = [...new Set(draft.extraModels.map((item) => item.trim()))]
      .filter(Boolean)
      .slice(0, 50)
    const keepKey = currentSavedKey && !nextKey
    const name = draft.name.trim() || target.preset.label
    const fields = {
      name,
      apiKey: desktop ? '' : nextKey,
      model: target.model,
      baseUrl: target.baseUrl,
      preset: draft.preset,
      protocol: draft.protocol,
      extraModels,
      mode,
      webUrl: webUrl || undefined,
      hasKey: keepKey ? editingEntry?.hasKey : false,
      keyHint: keepKey ? editingEntry?.keyHint : undefined,
    } as const

    try {
      if (editing.kind === 'new') {
        addModelEntry({
          id: draft.id,
          ...fields,
        })
        setEditing({ kind: 'model', id: draft.id })
      } else {
        updateModel(editing.id, fields)
      }
      if (nextKey) await saveModelKey(draft.id, nextKey)

      setDraft({
        ...draft,
        name,
        apiKey: '',
        model: target.model,
        baseUrl: target.baseUrl,
        extraModels,
        mode,
        webUrl,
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
    const typedKey = draft.apiKey.trim()
    const browserKey =
      !desktop && !presetChanged ? (editingEntry?.apiKey.trim() ?? '') : ''
    const keyless = allowsKeyless({
      preset: draft.preset,
      baseUrl: target.baseUrl,
    })
    // Skip the round-trip when the key is missing: point at the field instead.
    if (
      draft.mode !== 'web' &&
      !typedKey &&
      !browserKey &&
      !savedKey &&
      !keyless
    ) {
      setNote(draft.id, { tone: 'error', text: t('providers.required') })
      keyInput.current?.focus()
      return
    }
    setTesting(draft.id)
    setNote(draft.id, { tone: 'pending', text: t('providers.testing') })
    const result = await testConnection(draft.id, {
      apiKey: typedKey || browserKey,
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
    if (models.length <= 1) return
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
      setNote(draft.id, { tone: 'error', text: t('providers.deleteLast') })
    } catch (error) {
      setNote(draft.id, {
        tone: 'error',
        text: error instanceof Error ? error.message : String(error),
      })
    }
  }

  const probeOnce = async (provider: string): Promise<void> => {
    setProbing(provider)
    try {
      const result = await probeWebChat(provider)
      setWebOpen((current) => ({ ...current, [provider]: result.open }))
      setWebProbe((current) => ({ ...current, [provider]: result }))
      showToast(result.hint)
    } catch (error) {
      showToast(error instanceof Error ? error.message : String(error))
    } finally {
      setProbing(null)
    }
  }

  const loginSite = async (): Promise<void> => {
    if (!draft) return
    const selectedPreset =
      presetById(draft.preset) ?? customPreset(draft.protocol)
    const webUrl = draft.webUrl.trim() || selectedPreset.webUrl || ''
    if (!webUrl) {
      setNote(draft.id, { tone: 'error', text: t('providers.webUrlRequired') })
      return
    }
    if (!isHttpUrl(webUrl)) {
      setNote(draft.id, { tone: 'error', text: t('providers.webUrlInvalid') })
      return
    }
    try {
      await openWebChatWindow(
        draft.id,
        webUrl,
        draft.name.trim() || undefined,
      )
      setWebOpen((current) => ({ ...current, [draft.id]: true }))
      await probeOnce(draft.id)
    } catch (error) {
      showToast(error instanceof Error ? error.message : String(error))
    }
  }

  const closeSite = async (): Promise<void> => {
    if (!draft) return
    try {
      await closeWebChatWindow(draft.id)
      setWebOpen((current) => ({ ...current, [draft.id]: false }))
      setWebProbe((current) => ({ ...current, [draft.id]: undefined }))
    } catch (error) {
      showToast(error instanceof Error ? error.message : String(error))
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
    const webUrl = draft.webUrl.trim() || selectedPreset.webUrl || ''
    const loginLabel = siteReady
      ? t('providers.webLoggedIn')
      : siteOpen
        ? t('providers.webContinue')
        : t('providers.webLoginOpen')

    return (
      <div className="provider-form-inner">
        <div className="provider-field-row">
          <div className="provider-field">
            <span className="provider-field-label">{t('providers.name')}</span>
            <input
              ref={nameInput}
              type="text"
              value={draft.name}
              placeholder={selectedPreset.label}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => patchDraft({ name: event.target.value })}
            />
          </div>
          <div className="provider-field">
            <span className="provider-field-label">
              {t('providers.preset')}
            </span>
            <Select
              value={draft.preset}
              options={providerPresets.map((item) => ({
                value: item.id,
                label: item.label,
              }))}
              onChange={choosePreset}
              label={t('providers.preset')}
            />
            <span className="provider-field-hint">
              {selectedPreset.help}
            </span>
          </div>
        </div>

        {custom ? (
          <div className="provider-field">
            <span className="provider-field-label">
              {t('providers.protocol')}
            </span>
            <Select
              value={draft.protocol}
              options={PROTOCOL_OPTIONS}
              onChange={(value) => patchDraft({ protocol: value as Protocol })}
              label={t('providers.protocol')}
            />
          </div>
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
                  const activeModel = typedModel === model
                  return (
                    <span
                      key={model}
                      className={`provider-model-chip ${activeModel ? 'is-active' : ''}`}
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
          <div className="provider-field">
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
          </div>
        </div>

        <div className="provider-field">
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
            ref={keyInput}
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
        </div>

        <div className={`provider-webchat${siteReady ? ' is-ready' : ''}`}>
          <div className="provider-webchat-head">
            <span className="provider-field-label">
              <Globe2 size={11} />
              {t('providers.webMode')}
            </span>
            <Switch
              checked={draft.mode === 'web'}
              disabled={!desktop}
              onChange={(checked) =>
                patchDraft({ mode: checked ? 'web' : 'api' })
              }
              label={`${draft.name.trim() || selectedPreset.label} ${t('providers.webMode')}`}
            />
          </div>
          {draft.mode === 'web' ? (
            <>
              <div className="provider-field">
                <span className="provider-field-label">
                  {t('providers.webUrl')}
                </span>
                <input
                  type="url"
                  value={draft.webUrl}
                  placeholder={selectedPreset.webUrl ?? 'https://'}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(event) =>
                    patchDraft({ webUrl: event.target.value })
                  }
                />
                <span className="provider-field-hint">
                  {t('providers.webUrlHint')}
                </span>
              </div>
              <button
                type="button"
                className={`webchat-login${siteReady ? ' is-ready' : ''}`}
                disabled={!desktop || probing === draft.id || !webUrl}
                onClick={() => void loginSite()}
              >
                {probing === draft.id ? (
                  <Loader2 size={15} className="spin" />
                ) : siteReady ? (
                  <CheckCircle2 size={15} />
                ) : (
                  <LogIn size={15} />
                )}
                <span>{loginLabel}</span>
              </button>
              <div className="provider-webchat-row">
                {siteOpen ? (
                  <>
                    <button
                      type="button"
                      className="webchat-open"
                      disabled={probing === draft.id}
                      onClick={() => void probeOnce(draft.id)}
                    >
                      {t('providers.webProbe')}
                    </button>
                    <button
                      type="button"
                      className="webchat-open"
                      onClick={() => void closeSite()}
                    >
                      {t('providers.webClose')}
                    </button>
                  </>
                ) : null}
                <span
                  className={`provider-webchat-state${siteReady ? ' is-ready' : ''}`}
                >
                  {desktop
                    ? (siteProbe?.hint ??
                      (siteOpen ? t('providers.webNotLoggedIn') : ''))
                    : t('settings.webModeDesktop')}
                </span>
              </div>
            </>
          ) : null}
        </div>

        <div className="provider-form-actions">
          <div className="provider-actions-primary">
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
              disabled={testing === draft.id || draft.mode === 'web'}
              title={
                draft.mode === 'web'
                  ? t('providers.webTestHint')
                  : undefined
              }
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
          </div>
          <div className="provider-actions-secondary">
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
                disabled={models.length <= 1}
                title={
                  models.length <= 1
                    ? t('providers.deleteLast')
                    : t('providers.deleteModel')
                }
              >
                {armedDelete === draft.id
                  ? t('providers.deleteConfirm')
                  : t('providers.deleteModel')}
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={closeEditor}
              >
                {t('common.cancel')}
              </button>
            )}
          </div>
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
          {models.length} {t('providers.memberCount')}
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
                  {draft.name.trim() || t('providers.newModel')}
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
          const member = getAgent(entry.id)
          const webActive =
            entry.mode === 'web' && Boolean(resolveWebUrl(entry))
          const connected = entryConfigured(entry)
          const statusText = webActive
            ? t('private.webBadge')
            : connected
              ? t('providers.connected')
              : t('providers.unconfigured')

          return (
            <div
              key={entry.id}
              data-model-id={entry.id}
              className={`provider-card ${isEditing ? 'is-open' : ''}`}
            >
              <button
                type="button"
                className="provider-head"
                aria-expanded={isEditing}
                onClick={() => openEntry(entry)}
              >
                <Avatar author={entry.id} size="sm" />
                <span className="provider-head-copy">
                  <span className="provider-name">
                    {member.name}
                    <span className="provider-vendor">{entryPreset.label}</span>
                  </span>
                  <span className="provider-model-line">
                    {entry.model || t('providers.modelId')}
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
