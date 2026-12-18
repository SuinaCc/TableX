import { create } from 'zustand'
import type {
  Agenda,
  AgentId,
  AuthorId,
  ChatMessage,
  Deliverable,
  InspectorTab,
  RoomEntry,
  RoomRunSnapshot,
  RoomTemplate,
  RunStatus,
  SettingsCategory,
  TaskSpec,
  ThemeMode,
  Toast,
  View,
  WhiteboardItem,
} from '../types'
import { getAgent } from '../data/cast'
import { agendaForTemplate, normalizeAgenda } from '../data/agenda'
import { blankTask, roomSeeds } from '../data/rooms'
import { deleteRoomAgenda, loadRoomAgenda, saveRoomAgenda } from '../services/agendaStorage'
import { t } from '../i18n/zh'
import {
  isConfigured,
  streamProvider,
  type TokenUsage,
} from '../services/providers'
import type { ProviderConfigs } from '../services/providers/types'
import {
  deleteRoomRecord,
  deleteRoomRun,
  ensureRooms,
  listRoomEntries,
  listRoomRuns,
  loadRoomMembers,
  loadRoomRun,
  loadRoomRunById,
  loadRoomTask,
  renameRoomRecord,
  reorderRoomRecords,
  saveRoomArtifact,
  saveRoomMembers,
  saveRoomRecord,
  saveRoomRun,
  saveRoomTask,
  type RoomRunSummary,
} from '../services/roomStorage'
import {
  followUpPrompt,
  followUpSystemPrompt,
  runRoundtable,
  type RoundtableEvent,
} from '../services/roundtable'
import { autostartStatus, setAutostart } from '../services/system'
import { checkUpdate, type UpdateInfo } from '../services/updater'
import { costCnyFor, MONTHLY_BUDGET_CNY } from '../services/usage'
import { friendlyError } from '../utils/errorText'
import { isAccentId, type AccentId } from '../utils/accents'
import { mentionedMemberIds } from '../utils/mentions'
import { useProviderStore } from './useProviderStore'
import { useUsageStore } from './useUsageStore'

type Prefs = {
  theme?: ThemeMode
  reduceTransparency?: boolean
  reduceMotion?: boolean
  accent?: AccentId
  monthlyBudgetCny?: number
  roomId?: string
  autoUpdate?: boolean
  lastUpdateCheck?: string
}

export type CreateRoomInput = {
  title: string
  goal: string
  deliverable?: string
  /** Members to seat at the new table; defaults to all saved models. */
  memberIds?: AgentId[]
  /** Template whose agenda preset seeds the new room. */
  template?: RoomTemplate
}

type AppState = {
  view: View
  activeRoomId: string
  rooms: RoomEntry[]
  roomsBusy: boolean
  createRoomOpen: boolean
  privatePickerOpen: boolean
  invitePickerOpen: boolean
  adminRoomId: string | null
  theme: ThemeMode
  reduceTransparency: boolean
  reduceMotion: boolean
  accent: AccentId
  monthlyBudgetCny: number
  autoUpdate: boolean
  lastUpdateCheck: string
  autoStart: boolean
  autoStartLoaded: boolean
  updateInfo: UpdateInfo | null
  updateBusy: boolean
  settingsOpen: boolean
  /** Member whose card the settings sheet should open. */
  settingsModelId: string | null
  /** Category the settings sheet should land on (e.g. jump straight to models). */
  settingsCategory: SettingsCategory | null
  paletteOpen: boolean
  inspectorOpen: boolean
  inspectorTab: InspectorTab
  search: string
  toast: Toast | null
  whiteboardUnread: boolean
  deliverableUnread: boolean

  started: boolean
  playing: boolean
  finished: boolean
  runElapsed: number
  messages: ChatMessage[]
  typing: AgentId[]
  typingReply: AuthorId | null
  whiteboard: WhiteboardItem[]
  budgetUsed: number
  phaseIndex: number
  roomMembers: AgentId[]
  agenda: Agenda

  taskSpec: TaskSpec
  runStatus: RunStatus
  runId: string | null
  runCost: number
  runStartedAt: string | null
  runDeliverable: Deliverable | null
  streamingMessageId: string | null
  roomHydrated: boolean
  liveStarted: boolean
  taskSheetOpen: boolean
  followUpBusy: boolean
  lastFollowUpAgent: AgentId | null
  history: RoomRunSummary[]
  historyBusy: boolean

  setView: (view: View) => void
  setTheme: (theme: ThemeMode) => void
  setReduceTransparency: (value: boolean) => void
  setReduceMotion: (value: boolean) => void
  setAccent: (accent: AccentId) => void
  setMonthlyBudget: (value: number) => void
  setAutoUpdate: (value: boolean) => void
  loadAutoStart: () => Promise<void>
  setAutoStart: (value: boolean) => Promise<void>
  checkUpdates: (silent?: boolean) => Promise<void>
  autoCheckUpdates: () => Promise<void>
  openSettings: (modelId?: string, category?: SettingsCategory) => void
  closeSettings: () => void
  clearSettingsModelId: () => void
  openPalette: () => void
  closePalette: () => void
  togglePalette: () => void
  setSearch: (value: string) => void
  setInspectorOpen: (value: boolean) => void
  toggleInspector: () => void
  setInspectorTab: (tab: InspectorTab) => void
  showToast: (message: string) => void
  clearToast: () => void

  togglePlayback: () => void
  tickElapsed: () => void
  /** Resolves false when the utterance was rejected and kept as a draft. */
  sendUserMessage: (text: string) => Promise<boolean>
  followUp: (text: string) => Promise<void>
  stopFollowUp: () => void

  hydrateRooms: () => Promise<void>
  refreshRooms: () => Promise<void>
  switchRoom: (roomId: string) => Promise<void>
  createRoom: (input: CreateRoomInput) => Promise<void>
  openCreateRoom: () => void
  closeCreateRoom: () => void
  openPrivatePicker: () => void
  closePrivatePicker: () => void
  openInvitePicker: () => void
  closeInvitePicker: () => void
  inviteMember: (memberId: AgentId) => Promise<void>
  removeRoomMember: (memberId: AgentId) => Promise<void>
  openRoomAdmin: (roomId: string) => void
  closeRoomAdmin: () => void
  renameRoom: (roomId: string, title: string) => Promise<void>
  deleteRoom: (roomId: string) => Promise<void>
  moveRoom: (roomId: string, targetId: string) => Promise<void>
  hydrateRoom: () => Promise<void>
  refreshHistory: () => Promise<void>
  openHistoryRun: (runId: string) => Promise<void>
  deleteHistoryRun: (runId: string) => Promise<void>
  startLive: (
    seedText?: string,
    admission?: { configs: ProviderConfigs; participants: AgentId[] },
  ) => Promise<void>
  stopLive: () => void
  openTaskSheet: () => void
  closeTaskSheet: () => void
  updateTask: (patch: Partial<TaskSpec>) => void
  updateAgenda: (agenda: Agenda) => void
  resetAgenda: () => void
}

function now(): string {
  return new Date().toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

function uid(): string {
  const cryptoObject = globalThis.crypto
  if (cryptoObject && typeof cryptoObject.randomUUID === 'function') {
    return cryptoObject.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function agentName(agent: AgentId): string {
  return getAgent(agent).name
}

function defaultRoomMembers(): AgentId[] {
  return useProviderStore.getState().models.map((entry) => entry.id)
}

function quoteOf(text?: string): string | undefined {
  if (!text) return undefined
  const plain = text
    .replace(/\*\*/g, '')
    .replace(/`/g, '')
    .replace(/^[-*]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!plain) return undefined
  return plain.length > 68 ? `${plain.slice(0, 68)}…` : plain
}

function readPrefs(): Prefs {
  if (typeof window === 'undefined') return {}
  try {
    return JSON.parse(localStorage.getItem('tablex.prefs') ?? '{}') as Prefs
  } catch {
    return {}
  }
}

function persistPrefs(patch: Prefs): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(
      'tablex.prefs',
      JSON.stringify({ ...readPrefs(), ...patch }),
    )
  } catch {
    // Preferences are a nicety; ignore storage failures.
  }
}

function isTheme(value: string | null): value is ThemeMode {
  return value === 'system' || value === 'light' || value === 'dark'
}

const prefs = readPrefs()
const params =
  typeof window === 'undefined'
    ? null
    : new URLSearchParams(window.location.search)
const urlTheme = params?.get('theme') ?? null
const initialTheme: ThemeMode = isTheme(urlTheme)
  ? urlTheme
  : prefs.theme ?? 'system'
const initialReduceTransparency =
  params?.get('transparency') === 'reduced' ||
  prefs.reduceTransparency === true
const initialReduceMotion =
  params?.get('motion') === 'reduced' || prefs.reduceMotion === true
const initialAccent: AccentId = isAccentId(prefs.accent)
  ? prefs.accent
  : 'blue'
const initialBudget =
  typeof prefs.monthlyBudgetCny === 'number' &&
  Number.isFinite(prefs.monthlyBudgetCny) &&
  prefs.monthlyBudgetCny > 0
    ? Math.min(100_000, Math.round(prefs.monthlyBudgetCny))
    : MONTHLY_BUDGET_CNY
const initialAutoUpdate = prefs.autoUpdate !== false
const initialLastUpdateCheck =
  typeof prefs.lastUpdateCheck === 'string' ? prefs.lastUpdateCheck : ''
const savedRoomId =
  typeof prefs.roomId === 'string' && prefs.roomId.trim()
    ? prefs.roomId
    : roomSeeds[0]?.id ?? 'tutorial'
const initialView: View = (() => {
  const raw = params?.get('view')
  if (raw?.startsWith('private-')) {
    return { kind: 'private', agentId: raw.slice('private-'.length) }
  }
  if (raw) return { kind: 'room', id: raw }
  return { kind: 'room', id: savedRoomId }
})()
const initialRoomId =
  initialView.kind === 'room' ? initialView.id : savedRoomId
const initialSettingsOpen = params?.get('settings') === '1'
const initialInspectorOpen =
  typeof window === 'undefined' ? true : window.innerWidth > 1180

let toastTimer: number | undefined
let persistTimer: number | undefined
let liveController: AbortController | null = null
let followUpController: AbortController | null = null
let roomLoadSeq = 0

function cloneTask(task: TaskSpec): TaskSpec {
  return { ...task, constraints: [...task.constraints] }
}

function seedEntries(): RoomEntry[] {
  return roomSeeds.map((seed) => ({
    id: seed.id,
    title: seed.title,
    template: seed.template,
    task: cloneTask(seed.task),
    status: 'idle',
    updatedAt: null,
  }))
}

function snapshotOf(state: AppState): RoomRunSnapshot | null {
  if (!state.runId || !state.runStartedAt) return null
  return {
    runId: state.runId,
    status: state.runStatus,
    task: state.taskSpec,
    events: state.messages,
    whiteboard: state.whiteboard,
    deliverable: state.runDeliverable ?? undefined,
    usedTokens: state.budgetUsed,
    costCny: state.runCost,
    startedAt: state.runStartedAt,
    updatedAt: new Date().toISOString(),
    phaseIndex: state.phaseIndex,
  }
}

function schedulePersist(): void {
  if (typeof window === 'undefined') return
  // Throttle rather than debounce: streaming deltas arrive back to back, and a
  // debounce would postpone the write until the run ends.
  if (persistTimer) return
  persistTimer = window.setTimeout(() => {
    persistTimer = undefined
    const state = useAppStore.getState()
    const snapshot = snapshotOf(state)
    if (!snapshot) return
    void saveRoomRun(snapshot, state.activeRoomId).catch(() => {
      // The live state still renders; the next event retries persistence.
    })
  }, 700)
}

function persistRoomNow(): Promise<void> {
  if (typeof window !== 'undefined' && persistTimer) {
    window.clearTimeout(persistTimer)
    persistTimer = undefined
  }
  const state = useAppStore.getState()
  const snapshot = snapshotOf(state)
  if (!snapshot) return Promise.resolve()
  return saveRoomRun(snapshot, state.activeRoomId).catch(() => {
    // Storage is best-effort; the run remains in memory.
  })
}

/** Reset every per-room slice so switching cannot bleed state across rooms. */
function resetRoomState(room: RoomEntry | undefined): Partial<AppState> {
  return {
    started: false,
    playing: false,
    finished: false,
    runElapsed: 0,
    messages: [],
    typing: [],
    typingReply: null,
    whiteboard: [],
    budgetUsed: 0,
    phaseIndex: -1,
    roomMembers: defaultRoomMembers(),
    agenda: agendaForTemplate(room?.template ?? 'custom'),
    taskSpec: cloneTask(
      room?.task ?? blankTask(room?.title ?? '未命名圆桌'),
    ),
    runStatus: 'idle',
    runId: null,
    runCost: 0,
    runStartedAt: null,
    runDeliverable: null,
    streamingMessageId: null,
    roomHydrated: false,
    liveStarted: false,
    taskSheetOpen: false,
    followUpBusy: false,
    lastFollowUpAgent: null,
    history: [],
    historyBusy: false,
    whiteboardUnread: false,
    deliverableUnread: false,
    inspectorTab: 'overview',
    invitePickerOpen: false,
  }
}

function failedRunMessage(error: unknown): string {
  return friendlyError(error)
}

type LiveAdmission = { configs: ProviderConfigs; participants: AgentId[] }

export const useAppStore = create<AppState>((set, get) => {
  /**
   * Decide whether a live run may start. When it may not, route the user to the
   * exact surface that unblocks it (task sheet / invite picker / model settings)
   * and return null so callers can keep the user's draft intact.
   */
  const admitLive = async (): Promise<LiveAdmission | null> => {
    if (get().runStatus === 'running') return null
    followUpController?.abort()
    if (!get().roomHydrated) await get().hydrateRoom()
    if (!get().taskSpec.goal.trim()) {
      get().showToast('先填写任务目标')
      get().openTaskSheet()
      return null
    }

    const provider = useProviderStore.getState()
    const configs = provider.configs
    const modelIds = new Set(provider.models.map((entry) => entry.id))
    const roster = get().roomMembers.filter((id) => modelIds.has(id))
    if (roster.length === 0) {
      get().showToast(t('room.needMembers'))
      get().openInvitePicker()
      return null
    }
    const unconfigured = roster.filter((id) => !isConfigured(configs[id]))
    if (unconfigured.length === roster.length) {
      get().showToast(t('room.needMemberConfig'))
      // Land directly on the models category with the first unconfigured member
      // expanded, so the fix is one field away instead of hidden behind a tab.
      get().openSettings(unconfigured[0], 'models')
      return null
    }
    if (unconfigured.length > 0) {
      const missing = unconfigured.map((id) => getAgent(id).name)
      get().showToast(`跳过未配置成员：${missing.join(' / ')}`)
    }
    return {
      configs,
      participants: roster.filter((id) => isConfigured(configs[id])),
    }
  }

  return {
  view: initialView,
  activeRoomId: initialRoomId,
  rooms: seedEntries(),
  roomsBusy: false,
  createRoomOpen: false,
  privatePickerOpen: false,
  invitePickerOpen: false,
  adminRoomId: null,
  theme: initialTheme,
  reduceTransparency: initialReduceTransparency,
  reduceMotion: initialReduceMotion,
  accent: initialAccent,
  monthlyBudgetCny: initialBudget,
  autoUpdate: initialAutoUpdate,
  lastUpdateCheck: initialLastUpdateCheck,
  autoStart: false,
  autoStartLoaded: false,
  updateInfo: null,
  updateBusy: false,
  settingsOpen: initialSettingsOpen,
  settingsModelId: null,
  settingsCategory: null,
  paletteOpen: false,
  inspectorOpen: initialInspectorOpen,
  inspectorTab: 'overview',
  search: '',
  toast: null,
  whiteboardUnread: false,
  deliverableUnread: false,

  started: false,
  playing: false,
  finished: false,
  runElapsed: 0,
  messages: [],
  typing: [],
  typingReply: null,
  whiteboard: [],
  budgetUsed: 0,
  phaseIndex: -1,
  roomMembers: defaultRoomMembers(),

  agenda: agendaForTemplate(
    roomSeeds.find((seed) => seed.id === initialRoomId)?.template ?? 'custom',
  ),
  taskSpec: cloneTask(
    roomSeeds.find((seed) => seed.id === initialRoomId)?.task ??
      blankTask(
        roomSeeds.find((seed) => seed.id === initialRoomId)?.title ??
          '未命名圆桌',
      ),
  ),
  runStatus: 'idle',
  runId: null,
  runCost: 0,
  runStartedAt: null,
  runDeliverable: null,
  streamingMessageId: null,
  roomHydrated: false,
  liveStarted: false,
  taskSheetOpen: false,
  followUpBusy: false,
  lastFollowUpAgent: null,
  history: [],
  historyBusy: false,

  setView: (view) => {
    if (view.kind === 'room' && view.id !== get().activeRoomId) {
      void get().switchRoom(view.id)
      return
    }
    set({ view })
  },

  setTheme: (theme) => {
    persistPrefs({ theme })
    set({ theme })
  },

  setReduceTransparency: (value) => {
    persistPrefs({ reduceTransparency: value })
    set({ reduceTransparency: value })
  },

  setReduceMotion: (value) => {
    persistPrefs({ reduceMotion: value })
    set({ reduceMotion: value })
  },

  setAccent: (accent) => {
    persistPrefs({ accent })
    set({ accent })
  },

  setMonthlyBudget: (value) => {
    if (!Number.isFinite(value)) return
    const monthlyBudgetCny = Math.min(
      100_000,
      Math.max(1, Math.round(value)),
    )
    persistPrefs({ monthlyBudgetCny })
    set({ monthlyBudgetCny })
  },

  setAutoUpdate: (value) => {
    persistPrefs({ autoUpdate: value })
    set({ autoUpdate: value })
  },

  loadAutoStart: async () => {
    try {
      const enabled = await autostartStatus()
      set({ autoStart: enabled, autoStartLoaded: true })
    } catch {
      set({ autoStartLoaded: true })
    }
  },

  setAutoStart: async (value) => {
    try {
      const enabled = await setAutostart(value)
      set({ autoStart: enabled })
    } catch (error) {
      get().showToast(error instanceof Error ? error.message : String(error))
    }
  },

  checkUpdates: async (silent = false) => {
    if (get().updateBusy) return
    set({ updateBusy: true })
    try {
      const updateInfo = await checkUpdate()
      const lastUpdateCheck = new Date().toISOString()
      persistPrefs({ lastUpdateCheck })
      set({ updateInfo, lastUpdateCheck })
      if (!silent) {
        get().showToast(
          updateInfo.hasUpdate
            ? `${t('settings.newVersion')} v${updateInfo.latest}`
            : t('settings.upToDate'),
        )
      }
    } catch (error) {
      if (!silent) {
        get().showToast(error instanceof Error ? error.message : String(error))
      }
    } finally {
      set({ updateBusy: false })
    }
  },

  autoCheckUpdates: async () => {
    if (!get().autoUpdate) return
    const last = Date.parse(get().lastUpdateCheck)
    if (Number.isFinite(last) && Date.now() - last < 24 * 60 * 60 * 1000) {
      return
    }
    await get().checkUpdates(true)
    const info = get().updateInfo
    if (info?.hasUpdate) {
      get().showToast(`${t('settings.newVersion')} v${info.latest}`)
    }
  },

  openSettings: (modelId, category) =>
    set({
      settingsOpen: true,
      settingsModelId: modelId ?? null,
      settingsCategory: category ?? null,
    }),
  closeSettings: () =>
    set({ settingsOpen: false, settingsModelId: null, settingsCategory: null }),
  clearSettingsModelId: () => set({ settingsModelId: null }),
  openPalette: () => set({ paletteOpen: true }),
  closePalette: () => set({ paletteOpen: false }),
  togglePalette: () => set({ paletteOpen: !get().paletteOpen }),
  setSearch: (search) => set({ search }),
  setInspectorOpen: (inspectorOpen) => set({ inspectorOpen }),
  toggleInspector: () => set({ inspectorOpen: !get().inspectorOpen }),
  openCreateRoom: () =>
    set({
      createRoomOpen: true,
      adminRoomId: null,
      privatePickerOpen: false,
      invitePickerOpen: false,
    }),
  closeCreateRoom: () => set({ createRoomOpen: false }),
  openPrivatePicker: () =>
    set({
      privatePickerOpen: true,
      createRoomOpen: false,
      adminRoomId: null,
      invitePickerOpen: false,
    }),
  closePrivatePicker: () => set({ privatePickerOpen: false }),
  openInvitePicker: () => {
    if (get().runStatus === 'running' || get().followUpBusy) {
      get().showToast(t('room.rosterBusy'))
      return
    }
    set({
      invitePickerOpen: true,
      createRoomOpen: false,
      privatePickerOpen: false,
      adminRoomId: null,
    })
  },
  closeInvitePicker: () => set({ invitePickerOpen: false }),
  inviteMember: async (memberId) => {
    const state = get()
    if (state.runStatus === 'running' || state.followUpBusy) {
      state.showToast(t('room.rosterBusy'))
      return
    }
    const models = useProviderStore.getState().models
    if (!models.some((entry) => entry.id === memberId)) return
    if (state.roomMembers.includes(memberId)) return
    const roomMembers = [...state.roomMembers, memberId]
    set({ roomMembers })
    try {
      await saveRoomMembers(state.activeRoomId, roomMembers)
      get().showToast(t('room.memberInvited'))
    } catch {
      set({ roomMembers: state.roomMembers })
      get().showToast(t('room.rosterFailed'))
    }
  },
  removeRoomMember: async (memberId) => {
    const state = get()
    if (state.runStatus === 'running' || state.followUpBusy) {
      state.showToast(t('room.rosterBusy'))
      return
    }
    if (!state.roomMembers.includes(memberId)) return
    const roomMembers = state.roomMembers.filter((id) => id !== memberId)
    set({ roomMembers })
    try {
      await saveRoomMembers(state.activeRoomId, roomMembers)
      get().showToast(t('room.memberRemoved'))
    } catch {
      set({ roomMembers: state.roomMembers })
      get().showToast(t('room.rosterFailed'))
    }
  },
  openRoomAdmin: (roomId) =>
    set({
      adminRoomId: roomId,
      createRoomOpen: false,
      privatePickerOpen: false,
      invitePickerOpen: false,
    }),
  closeRoomAdmin: () => set({ adminRoomId: null }),

  setInspectorTab: (tab) => {
    set({
      inspectorTab: tab,
      ...(tab === 'whiteboard' ? { whiteboardUnread: false } : {}),
      ...(tab === 'deliverable' ? { deliverableUnread: false } : {}),
    })
  },

  showToast: (message) => {
    const toast: Toast = { id: uid(), message }
    set({ toast })
    if (typeof window !== 'undefined') {
      if (toastTimer) window.clearTimeout(toastTimer)
      toastTimer = window.setTimeout(() => set({ toast: null }), 2600)
    }
  },

  clearToast: () => {
    if (typeof window !== 'undefined' && toastTimer) {
      window.clearTimeout(toastTimer)
    }
    set({ toast: null })
  },

  togglePlayback: () => {
    const state = get()
    if (state.runStatus === 'running') {
      state.stopLive()
    } else if (state.runStatus === 'idle') {
      // New flow: idle sessions start by user utterance, not a start button.
      state.showToast('在下方输入你的第一句话，圆桌会结合任务目标开始讨论')
      if (typeof document !== 'undefined') {
        document.querySelector<HTMLTextAreaElement>('.composer textarea')?.focus()
      }
    } else {
      void state.startLive()
    }
  },

  tickElapsed: () => {
    if (get().runStatus !== 'running') return
    set({ runElapsed: get().runElapsed + 1000 })
  },

  sendUserMessage: async (text) => {
    const trimmed = text.trim()
    if (!trimmed) return false
    const state = get()
    if (state.followUpBusy) {
      get().showToast('正在回复，请稍候')
      return false
    }
    const canFollowUp =
      Boolean(state.runId) &&
      (state.runStatus === 'done' ||
        state.runStatus === 'stopped' ||
        state.runStatus === 'error')

    const appendUserMessage = (): void => {
      set({
        started: true,
        messages: [
          ...get().messages,
          {
            id: uid(),
            kind: 'message',
            author: 'you',
            text: trimmed,
            time: now(),
          },
        ],
      })
      schedulePersist()
    }

    if (canFollowUp) {
      appendUserMessage()
      void get().followUp(trimmed)
      return true
    }
    if (state.runStatus === 'running') {
      appendUserMessage()
      get().showToast('已记录插话，会带进后续轮次')
      return true
    }
    // Idle: the user's first utterance starts the roundtable. startLive injects
    // this text as the opening message so it joins the goal in round 1.
    const admission = await admitLive()
    if (!admission) return false
    void get().startLive(trimmed, admission)
    return true
  },

  followUp: async (text) => {
    const question = text.trim()
    if (!question) return
    const state = get()
    if (!state.runId || state.followUpBusy) return
    if (!state.roomHydrated) await get().hydrateRoom()

    const runId = state.runId
    const controller = new AbortController()
    followUpController = controller
    const release = (): void => {
      if (followUpController === controller) followUpController = null
    }
    const finish = (patch: Partial<AppState>): void => {
      if (get().runId !== runId) return
      set({
        followUpBusy: false,
        streamingMessageId: null,
        typing: [],
        typingReply: null,
        ...patch,
      })
      void persistRoomNow()
    }

    const configs = useProviderStore.getState().configs
    const members = get().roomMembers.filter((id) => configs[id] !== undefined)
    if (members.length === 0) {
      finish({})
      get().showToast(t('room.needMembers'))
      get().openInvitePicker()
      return
    }

    // Build the speaker queue. Host responds first, then explicitly @-mentioned
    // members in the order they appear. Replies may @ more members; those are
    // appended by consumeMentions so the discussion chains naturally.
    const host = members[0]
    const queue: AgentId[] = [host]
    for (const id of mentionedMemberIds(question, members)) {
      if (!queue.includes(id)) queue.push(id)
    }
    const answered = new Set<AgentId>()
    const prompt = followUpPrompt({
      task: get().taskSpec,
      deliverable: get().runDeliverable,
      messages: get().messages,
      question,
    })
    let lastAgent: AgentId | null = null
    let timedOut = false

    const consumeMentions = (replyText: string): void => {
      for (const id of mentionedMemberIds(replyText, members)) {
        if (!answered.has(id) && !queue.includes(id)) queue.push(id)
      }
    }

    set({ followUpBusy: true })

    while (queue.length > 0) {
      if (controller.signal.aborted || get().runId !== runId) break
      const agent = queue.shift() as AgentId
      if (answered.has(agent)) continue
      const config = configs[agent]
      if (!config || !isConfigured(config)) {
        get().showToast(`请先在设置中配置 ${agentName(agent)}`)
        continue
      }
      answered.add(agent)

      const id = uid()
      set({
        streamingMessageId: id,
        typing: [agent],
        typingReply: null,
        messages: [
          ...get().messages,
          { id, kind: 'message', author: agent, text: '', time: now() },
        ],
      })
      schedulePersist()

      let reply = ''
      let firstToken = false
      const timeoutMs = config.mode === 'web' ? 120_000 : 60_000
      const watchdog = setTimeout(() => {
        if (firstToken) return
        timedOut = true
        controller.abort()
      }, timeoutMs)
      const markFirst = (): void => {
        if (firstToken) return
        firstToken = true
        clearTimeout(watchdog)
      }
      const usage: TokenUsage = {}
      let failed: unknown = null
      try {
        await streamProvider(agent, {
          config,
          system: followUpSystemPrompt(agent),
          messages: [{ role: 'user', content: prompt }],
          signal: controller.signal,
          maxTokens: 900,
          handlers: {
            onDelta: (delta) => {
              markFirst()
              if (get().runId !== runId) return
              reply += delta
              set({
                messages: get().messages.map((message) =>
                  message.id === id
                    ? { ...message, text: `${message.text ?? ''}${delta}` }
                    : message,
                ),
              })
              schedulePersist()
            },
            onReplace: (full) => {
              markFirst()
              if (get().runId !== runId) return
              reply = full
              set({
                messages: get().messages.map((message) =>
                  message.id === id ? { ...message, text: full } : message,
                ),
              })
              schedulePersist()
            },
            onUsage: (value) => {
              if (typeof value.inputTokens === 'number') {
                usage.inputTokens = value.inputTokens
              }
              if (typeof value.outputTokens === 'number') {
                usage.outputTokens = value.outputTokens
              }
            },
          },
        })
      } catch (error) {
        failed = error
      }
      clearTimeout(watchdog)

      if (controller.signal.aborted || get().runId !== runId) {
        finish(
          reply.trim()
            ? { lastFollowUpAgent: lastAgent }
            : {
                lastFollowUpAgent: lastAgent,
                messages: get().messages.filter((message) => message.id !== id),
              },
        )
        release()
        if (timedOut) get().showToast('追问超时，可重试')
        return
      }

      if (failed !== null) {
        set({
          messages: [
            ...get().messages.filter((message) => message.id !== id),
            {
              id: uid(),
              kind: 'conductor',
              text: `${agentName(agent)} 追问失败：${failedRunMessage(failed)}`,
              time: now(),
              tone: 'error',
            },
          ],
        })
        get().showToast('追问失败，详情见对话')
        continue
      }

      const finalText = reply.trim()
      if (!finalText) {
        set({
          messages: [
            ...get().messages.filter((message) => message.id !== id),
            {
              id: uid(),
              kind: 'conductor',
              text: `${agentName(agent)} 没有返回内容。`,
              time: now(),
              tone: 'error',
            },
          ],
        })
        continue
      }

      const inputTokens = usage.inputTokens ?? Math.ceil(prompt.length / 2)
      const outputTokens = usage.outputTokens ?? Math.ceil(finalText.length / 2)
      const tokens = inputTokens + outputTokens
      const viaWeb = config.mode === 'web'
      lastAgent = agent

      set({
        budgetUsed: get().budgetUsed + tokens,
        lastFollowUpAgent: agent,
        messages: get().messages.map((message) =>
          message.id === id ? { ...message, text: finalText } : message,
        ),
        ...(tokens > 0 && !viaWeb
          ? {
              runCost:
                get().runCost +
                costCnyFor(agent, config.model, inputTokens, outputTokens),
            }
          : {}),
      })

      if (tokens > 0 && !viaWeb) {
        void useUsageStore.getState().record({
          agent,
          model: config.model,
          inputTokens,
          outputTokens,
          source: 'room',
        })
      }

      consumeMentions(finalText)
    }

    release()
    finish({ lastFollowUpAgent: lastAgent })
  },

  stopFollowUp: () => {
    followUpController?.abort()
  },

  hydrateRooms: async () => {
    set({ roomsBusy: true })
    try {
      const entries = await ensureRooms()
      set({ rooms: entries })
      if (!entries.some((room) => room.id === get().activeRoomId)) {
        const fallback = entries[0]
        if (!fallback) return
        if (get().view.kind === 'room') {
          await get().switchRoom(fallback.id)
        } else {
          persistPrefs({ roomId: fallback.id })
          set({ activeRoomId: fallback.id, ...resetRoomState(fallback) })
        }
      }
    } catch {
      // Keep the built-in room list when storage is unavailable.
    } finally {
      set({ roomsBusy: false })
    }
  },

  refreshRooms: async () => {
    try {
      const entries = await listRoomEntries()
      if (entries.length > 0) set({ rooms: entries })
    } catch {
      // The sidebar keeps its last known list.
    }
  },

  switchRoom: async (roomId) => {
    const state = get()
    if (roomId === state.activeRoomId) {
      if (state.view.kind !== 'room') {
        set({ view: { kind: 'room', id: roomId } })
      }
      if (!state.roomHydrated) await get().hydrateRoom()
      void get().refreshHistory()
      return
    }
    if (state.runStatus === 'running' || state.followUpBusy) {
      state.showToast(t('toast.switchBusy'))
      return
    }
    const room = state.rooms.find((entry) => entry.id === roomId)
    if (!room) {
      state.showToast(t('toast.roomMissing'))
      return
    }
    await persistRoomNow()
    roomLoadSeq += 1
    persistPrefs({ roomId })
    set({
      activeRoomId: roomId,
      view: { kind: 'room', id: roomId },
      ...resetRoomState(room),
    })
    await get().hydrateRoom()
    void get().refreshHistory()
    void get().refreshRooms()
  },

  createRoom: async (input) => {
    const title = input.title.trim()
    const goal = input.goal.trim()
    if (!title || !goal) {
      get().showToast(t('createRoom.empty'))
      return
    }
    const stamp = new Date().toISOString()
    const roomId = `room-${uid()}`
    const template: RoomTemplate = input.template ?? 'custom'
    const taskSpec: TaskSpec = {
      title,
      goal,
      deliverable: input.deliverable?.trim() || 'Markdown 交付物',
      constraints: [],
      budgetTokens: 50_000,
    }
    try {
      await saveRoomRecord({
        roomId,
        title,
        template,
        createdAt: stamp,
        updatedAt: stamp,
      })
      await saveRoomTask(taskSpec, roomId)
      const models = useProviderStore.getState().models
      const allowed = new Set(models.map((model) => model.id))
      const memberIds = [
        ...new Set(
          input.memberIds ?? models.map((model) => model.id),
        ),
      ].filter((id) => allowed.has(id))
      let rosterSaved = true
      try {
        await saveRoomMembers(roomId, memberIds)
      } catch {
        rosterSaved = false
      }
      // Seed this room's editable agenda from the chosen template preset.
      try {
        await saveRoomAgenda(roomId, agendaForTemplate(template))
      } catch {
        // Agenda stays on the template default in memory if storage fails.
      }
      const entries = await listRoomEntries()
      set({ rooms: entries })
      await get().switchRoom(roomId)
      get().closeCreateRoom()
      get().showToast(
        t(rosterSaved ? 'createRoom.created' : 'room.rosterFailed'),
      )
    } catch {
      get().showToast(t('createRoom.failed'))
    }
  },

  renameRoom: async (roomId, title) => {
    const trimmed = title.trim().slice(0, 40)
    if (!trimmed) {
      get().showToast(t('room.admin.nameEmpty'))
      return
    }
    try {
      await renameRoomRecord(roomId, trimmed)
      set({
        rooms: get().rooms.map((room) =>
          room.id === roomId ? { ...room, title: trimmed } : room,
        ),
      })
      get().showToast(t('room.admin.renamed'))
      void get().refreshRooms()
    } catch {
      get().showToast(t('room.admin.renameFailed'))
    }
  },

  deleteRoom: async (roomId) => {
    const state = get()
    if (state.rooms.length <= 1) {
      state.showToast(t('room.admin.lastRoom'))
      return
    }
    const fallback = state.rooms.find((room) => room.id !== roomId)
    if (!fallback) return
    const isActive = state.activeRoomId === roomId
    if (isActive && (state.runStatus === 'running' || state.followUpBusy)) {
      state.showToast(t('toast.switchBusy'))
      return
    }
    try {
      // Flush the room's latest snapshot before its rows are removed.
      if (isActive) await persistRoomNow()
      await deleteRoomRecord(roomId)
      void deleteRoomAgenda(roomId).catch(() => {})
      set({
        rooms: state.rooms.filter((room) => room.id !== roomId),
        adminRoomId: null,
      })
      if (isActive) {
        roomLoadSeq += 1
        persistPrefs({ roomId: fallback.id })
        set({
          activeRoomId: fallback.id,
          ...(state.view.kind === 'room'
            ? { view: { kind: 'room', id: fallback.id } as View }
            : {}),
          ...resetRoomState(fallback),
        })
        await get().refreshRooms()
        await get().hydrateRoom()
        void get().refreshHistory()
      } else {
        void get().refreshRooms()
      }
      get().showToast(t('room.admin.deleted'))
    } catch {
      get().showToast(t('room.admin.deleteFailed'))
    }
  },

  moveRoom: async (roomId, targetId) => {
    const state = get()
    if (roomId === targetId) return
    const ids = state.rooms.map((room) => room.id)
    const from = ids.indexOf(roomId)
    const to = ids.indexOf(targetId)
    if (from < 0 || to < 0) return
    const nextIds = [...ids]
    nextIds.splice(from, 1)
    // Moving up lands above the target; moving down lands below it.
    const anchor = nextIds.indexOf(targetId)
    nextIds.splice(from < to ? anchor + 1 : anchor, 0, roomId)
    const byId = new Map(state.rooms.map((room) => [room.id, room]))
    set({
      rooms: nextIds
        .map((id) => byId.get(id))
        .filter((room): room is RoomEntry => Boolean(room)),
    })
    try {
      await reorderRoomRecords(nextIds)
    } catch {
      set({ rooms: state.rooms })
      get().showToast(t('room.admin.reorderFailed'))
    }
  },

  hydrateRoom: async () => {
    if (get().roomHydrated) return
    const roomId = get().activeRoomId
    const seq = ++roomLoadSeq
    try {
      const [storedTask, run, storedMembers, storedAgenda] = await Promise.all([
        loadRoomTask(roomId),
        loadRoomRun(roomId),
        loadRoomMembers(roomId).catch(() => undefined),
        loadRoomAgenda(roomId).catch(() => null),
      ])
      if (seq !== roomLoadSeq || get().activeRoomId !== roomId) return
      const roomMembers = storedMembers ?? defaultRoomMembers()
      if (storedMembers === null) {
        void saveRoomMembers(roomId, roomMembers).catch(() => {})
      }
      const template =
        get().rooms.find((entry) => entry.id === roomId)?.template ?? 'custom'
      const agenda =
        storedAgenda ?? agendaForTemplate(template)
      if (storedAgenda === null) {
        void saveRoomAgenda(roomId, agenda).catch(() => {})
      }
      if (!run) {
        set({
          roomMembers,
          agenda,
          ...(storedTask ? { taskSpec: storedTask } : {}),
        })
      } else {
        const messages = [...run.events]
        let status = run.status
        if (status === 'running') {
          status = 'stopped'
          messages.push({
            id: uid(),
            kind: 'conductor',
            text: '上次运行在应用关闭时中断，已保留现有记录。',
            time: now(),
          })
        }
        const phaseIndex = Math.max(
          -1,
          messages.filter((message) => message.kind === 'phase').length - 1,
        )
        set({
          roomMembers,
          agenda,
          taskSpec: storedTask ?? run.task,
          runId: run.runId,
          runStatus: status,
          messages,
          whiteboard: run.whiteboard,
          budgetUsed: run.usedTokens,
          runCost: run.costCny,
          runDeliverable: run.deliverable ?? null,
          runStartedAt: run.startedAt,
          phaseIndex,
          started: messages.length > 0,
          playing: false,
          finished: status !== 'idle',
          liveStarted: true,
          typing: [],
          typingReply: null,
          streamingMessageId: null,
        })
        if (status !== run.status) void persistRoomNow()
      }
    } catch {
      // Keep the default task when local storage is unavailable.
    }
    if (seq !== roomLoadSeq || get().activeRoomId !== roomId) return
    set({ roomHydrated: true })
  },

  refreshHistory: async () => {
    const roomId = get().activeRoomId
    set({ historyBusy: true })
    try {
      const runs = await listRoomRuns(roomId)
      if (get().activeRoomId !== roomId) return
      set({ history: runs, historyBusy: false })
    } catch {
      if (get().activeRoomId !== roomId) return
      set({ historyBusy: false })
    }
  },

  openHistoryRun: async (runId) => {
    const state = get()
    if (state.runStatus === 'running') {
      get().showToast('运行中，先停止再载入历史')
      return
    }
    if (!state.roomHydrated) await get().hydrateRoom()
    const roomId = get().activeRoomId
    try {
      const run = await loadRoomRunById(runId)
      if (get().activeRoomId !== roomId) return
      if (!run) {
        get().showToast('没有找到这条运行记录')
        return
      }
      const messages = [...run.events]
      let status = run.status
      if (status === 'running') {
        status = 'stopped'
        messages.push({
          id: uid(),
          kind: 'conductor',
          text: '这条运行在应用关闭时中断，已保留现有记录。',
          time: now(),
        })
      }
      const phaseIndex = Math.max(
        -1,
        messages.filter((message) => message.kind === 'phase').length - 1,
      )
      set({
        runId: run.runId,
        runStatus: status,
        taskSpec: run.task,
        messages,
        whiteboard: run.whiteboard,
        budgetUsed: run.usedTokens,
        runCost: run.costCny,
        runDeliverable: run.deliverable ?? null,
        runStartedAt: run.startedAt,
        phaseIndex,
        started: messages.length > 0,
        playing: false,
        finished: status !== 'idle',
        liveStarted: true,
        typing: [],
        typingReply: null,
        streamingMessageId: null,
        followUpBusy: false,
        lastFollowUpAgent: null,
        whiteboardUnread: false,
        deliverableUnread: false,
      })
      get().showToast('已载入历史运行')
    } catch {
      get().showToast('载入历史运行失败')
    }
  },

  deleteHistoryRun: async (runId) => {
    try {
      await deleteRoomRun(runId)
      const isCurrent = get().runId === runId
      set({ history: get().history.filter((run) => run.runId !== runId) })
      if (isCurrent) {
        set({
          runId: null,
          runStatus: 'idle',
          runStartedAt: null,
          runDeliverable: null,
          messages: [],
          whiteboard: [],
          budgetUsed: 0,
          runCost: 0,
          phaseIndex: -1,
          started: false,
          playing: false,
          finished: false,
          liveStarted: false,
          typing: [],
          typingReply: null,
          streamingMessageId: null,
          followUpBusy: false,
          lastFollowUpAgent: null,
        })
      }
      get().showToast('已删除运行记录')
      void get().refreshRooms()
    } catch {
      get().showToast('删除失败')
    }
  },

  startLive: async (seedText, admission) => {
    const resolved = admission ?? (await admitLive())
    if (!resolved) return
    const { configs, participants } = resolved

    liveController?.abort()
    const controller = new AbortController()
    liveController = controller

    const roomId = get().activeRoomId
    const taskSpec = get().taskSpec
    const runId = uid()
    const startedAt = new Date().toISOString()
    const seedBoard: WhiteboardItem[] = [
      {
        id: uid(),
        category: '目标',
        text: taskSpec.goal,
        author: 'you',
        time: now(),
      },
      ...taskSpec.constraints.map<WhiteboardItem>((constraint) => ({
        id: uid(),
        category: '约束',
        text: constraint,
        author: 'you',
        time: now(),
      })),
    ]

    set({
      liveStarted: true,
      started: true,
      playing: true,
      finished: false,
      runStatus: 'running',
      runId,
      runStartedAt: startedAt,
      runCost: 0,
      runDeliverable: null,
      messages: [
        ...(seedText
          ? [
              {
                id: uid(),
                kind: 'message',
                author: 'you',
                text: seedText,
                time: now(),
              } as ChatMessage,
            ]
          : []),
        ...seedBoard.map<ChatMessage>((item) => ({
          id: uid(),
          kind: 'whiteboard',
          whiteboard: item,
          time: item.time,
        })),
      ],
      whiteboard: seedBoard,
      typing: [],
      typingReply: null,
      budgetUsed: 0,
      phaseIndex: -1,
      runElapsed: 0,
      streamingMessageId: null,
      whiteboardUnread: false,
      deliverableUnread: false,
      followUpBusy: false,
      lastFollowUpAgent: null,
    })
    void saveRoomTask(taskSpec, roomId).catch(() => {})

    const emit = (event: RoundtableEvent): void => {
      const state = get()
      if (state.runId !== runId) return
      switch (event.type) {
        case 'phase':
          set({
            phaseIndex: event.index,
            messages: [
              ...state.messages,
              {
                id: uid(),
                kind: 'phase',
                phase: event.phase,
                time: now(),
              },
            ],
          })
          break
        case 'conductor':
          set({
            messages: [
              ...state.messages,
              {
                id: uid(),
                kind: 'conductor',
                text: event.text,
                time: now(),
                ...(event.tone ? { tone: event.tone } : {}),
              },
            ],
          })
          break
        case 'typing':
          set({ typing: event.agents, typingReply: event.replyTo ?? null })
          break
        case 'messageStart': {
          const replyTarget = event.replyTo
            ? [...state.messages]
                .reverse()
                .find(
                  (message) =>
                    message.kind === 'message' &&
                    message.author === event.replyTo &&
                    message.text,
                )
            : undefined
          set({
            streamingMessageId: event.id,
            messages: [
              ...state.messages,
              {
                id: event.id,
                kind: 'message',
                author: event.agent,
                text: '',
                time: now(),
                ...(event.replyTo
                  ? {
                      replyTo: event.replyTo,
                      replyToId: replyTarget?.id,
                      quote: quoteOf(replyTarget?.text),
                    }
                  : {}),
              },
            ],
          })
          break
        }
        case 'delta':
          set({
            messages: state.messages.map((message) =>
              message.id === event.id
                ? { ...message, text: `${message.text ?? ''}${event.text}` }
                : message,
            ),
          })
          break
        case 'replace':
          set({
            messages: state.messages.map((message) =>
              message.id === event.id
                ? { ...message, text: event.text }
                : message,
            ),
          })
          break
        case 'messageEnd': {
          set({
            messages: state.messages.map((message) =>
              message.id === event.id
                ? { ...message, text: event.text }
                : message,
            ),
            streamingMessageId: null,
            typing: [],
            typingReply: null,
          })
          const tokens = event.inputTokens + event.outputTokens
          const viaWeb =
            useProviderStore.getState().configs[event.agent]?.mode === 'web'
          if (tokens > 0 && !viaWeb) {
            set({
              runCost:
                get().runCost +
                costCnyFor(
                  event.agent,
                  event.model,
                  event.inputTokens,
                  event.outputTokens,
                ),
            })
            void useUsageStore.getState().record({
              agent: event.agent,
              model: event.model,
              inputTokens: event.inputTokens,
              outputTokens: event.outputTokens,
              source: 'room',
            })
          }
          break
        }
        case 'messageFail': {
          set({
            messages: state.messages.filter((message) => message.id !== event.id),
            streamingMessageId: null,
            typing: [],
            typingReply: null,
          })
          break
        }
        case 'activity':
          set({
            messages: [
              ...state.messages,
              {
                id: uid(),
                kind: 'activity',
                time: now(),
                activity: {
                  id: uid(),
                  agent: event.agent,
                  kind: event.kind,
                  title: event.title,
                  detail: event.detail,
                  duration: event.duration,
                  to: event.to,
                  time: now(),
                },
              },
            ],
          })
          break
        case 'whiteboard': {
          const item = event.item
          set({
            whiteboard: [...state.whiteboard, item],
            messages: [
              ...state.messages,
              { id: uid(), kind: 'whiteboard', whiteboard: item, time: item.time },
            ],
            whiteboardUnread:
              !state.inspectorOpen || state.inspectorTab !== 'whiteboard',
          })
          break
        }
        case 'budget':
          set({ budgetUsed: event.used })
          break
        case 'deliverable': {
          // On narrow layouts the inspector is an overlay drawer: forcing it
          // open would cover the stage, so surface an unread badge instead.
          const narrow =
            typeof window !== 'undefined' && window.innerWidth <= 1180
          set({
            runDeliverable: event.deliverable,
            messages: [
              ...state.messages,
              { id: uid(), kind: 'deliverable', time: now() },
            ],
            ...(narrow ? {} : { inspectorOpen: true }),
            inspectorTab: 'deliverable',
            deliverableUnread: narrow,
          })
          void saveRoomArtifact(
            event.deliverable,
            get().runId ?? '',
          ).catch(() => {})
          break
        }
      }
      schedulePersist()
    }

    try {
      const result = await runRoundtable({
        task: taskSpec,
        configs,
        participants,
        host: participants[0],
        agenda: get().agenda,
        signal: controller.signal,
        userNotes: () => {
          const messages = get().messages
          return messages
            .filter(
              (message) =>
                message.kind === 'message' &&
                message.author === 'you' &&
                message.text,
            )
            .slice(-3)
            .map((message) => message.text ?? '')
        },
        emit,
      })

      if (get().runId !== runId) return
      if (result.status === 'done') {
        set({
          runStatus: 'done',
          playing: false,
          finished: true,
          typing: [],
          typingReply: null,
          streamingMessageId: null,
        })
      } else if (result.reason === 'failed') {
        // Individual member failures are already noted in the transcript; the
        // run only reaches this branch when no deliverable could be produced.
        set({
          runStatus: 'error',
          playing: false,
          finished: true,
          typing: [],
          typingReply: null,
          streamingMessageId: null,
          messages: [
            ...get().messages,
            {
              id: uid(),
              kind: 'conductor',
              text: '运行出错：未能生成交付物。已保留当前讨论，可重新运行或调整成员后重试。',
              time: now(),
              tone: 'error',
            },
          ],
        })
        get().showToast('圆桌运行出错，详情见对话')
      } else {
        const reason =
          result.reason === 'budget'
            ? '预算已用尽，运行已停止。已保留当前内容。'
            : '已停止。已保留当前内容。'
        set({
          runStatus: 'stopped',
          playing: false,
          finished: true,
          typing: [],
          typingReply: null,
          streamingMessageId: null,
          messages: [
            ...get().messages,
            { id: uid(), kind: 'conductor', text: reason, time: now() },
          ],
        })
      }
    } catch (error) {
      if (get().runId !== runId) return
      if (controller.signal.aborted) {
        set({
          runStatus: 'stopped',
          playing: false,
          finished: true,
          typing: [],
          typingReply: null,
          streamingMessageId: null,
        })
      } else {
        set({
          runStatus: 'error',
          playing: false,
          finished: true,
          typing: [],
          typingReply: null,
          streamingMessageId: null,
          messages: [
            ...get().messages,
            {
              id: uid(),
              kind: 'conductor',
              text: `运行出错：${failedRunMessage(error)}`,
              time: now(),
              tone: 'error',
            },
          ],
        })
        get().showToast('圆桌运行出错，详情见对话')
      }
    } finally {
      if (liveController === controller) liveController = null
      if (get().activeRoomId === roomId) {
        void persistRoomNow().then(() => get().refreshRooms())
      } else {
        void get().refreshRooms()
      }
    }
  },

  stopLive: () => {
    liveController?.abort()
  },

  openTaskSheet: () => set({ taskSheetOpen: true }),
  closeTaskSheet: () => set({ taskSheetOpen: false }),

  updateTask: (patch) => {
    if (get().runStatus === 'running') return
    const next: TaskSpec = {
      ...get().taskSpec,
      ...patch,
      budgetTokens: Math.max(
        2000,
        Math.round(patch.budgetTokens ?? get().taskSpec.budgetTokens),
      ),
    }
    set({ taskSpec: next })
    void saveRoomTask(next, get().activeRoomId)
      .then(() => get().refreshRooms())
      .catch(() => {})
  },

  updateAgenda: (agenda) => {
    if (get().runStatus === 'running') return
    const next = normalizeAgenda(agenda, get().roomMembers)
    set({ agenda: next })
    void saveRoomAgenda(get().activeRoomId, next).catch(() => {})
  },

  resetAgenda: () => {
    if (get().runStatus === 'running') return
    const roomId = get().activeRoomId
    const template =
      get().rooms.find((entry) => entry.id === roomId)?.template ?? 'custom'
    const next = agendaForTemplate(template)
    set({ agenda: next })
    void saveRoomAgenda(roomId, next).catch(() => {})
    get().showToast('已恢复模板默认议程')
  },
  }
})
