import { legacyRoomSeeds, roomSeeds } from '../data/rooms'
import type {
  AgentId,
  ChatMessage,
  Deliverable,
  RoomEntry,
  RoomRunSnapshot,
  RoomTemplate,
  RunStatus,
  TaskSpec,
  WhiteboardItem,
} from '../types'
import { isTauriRuntime } from './platform'

export const ROOM_ID = 'product-review'

const TASK_KEY = 'tablex.room.task.v1'
const RUN_KEY = 'tablex.room.run.v1'
const ROOMS_KEY = 'tablex.rooms.v1'
const MEMBERS_KEY = 'tablex.room.members.v1'

type StoredRoomListItem = {
  roomId: string
  title: string
  template: string
  createdAt: string
  updatedAt: string
  taskJson: string | null
  runStatus: string | null
  runUpdatedAt: string | null
}

export type RoomRecord = {
  roomId: string
  title: string
  template: RoomTemplate
  createdAt: string
  updatedAt: string
}

function taskKey(roomId: string): string {
  return `${TASK_KEY}:${roomId}`
}

function runKey(roomId: string): string {
  return `${RUN_KEY}:${roomId}`
}

function isTemplate(value: unknown): value is RoomTemplate {
  return (
    value === 'product' ||
    value === 'code' ||
    value === 'reading' ||
    value === 'custom'
  )
}

function isRoomRecord(value: unknown): value is RoomRecord {
  if (!value || typeof value !== 'object') return false
  const room = value as Partial<RoomRecord>
  return (
    typeof room.roomId === 'string' &&
    Boolean(room.roomId.trim()) &&
    typeof room.title === 'string' &&
    Boolean(room.title.trim()) &&
    isTemplate(room.template) &&
    typeof room.createdAt === 'string' &&
    typeof room.updatedAt === 'string'
  )
}

function readBrowserRooms(): RoomRecord[] {
  if (typeof window === 'undefined') return []
  const parsed = parse<unknown>(localStorage.getItem(ROOMS_KEY))
  if (!Array.isArray(parsed)) return []
  return parsed.filter(isRoomRecord)
}

function writeBrowserRooms(rooms: RoomRecord[]): void {
  if (typeof window === 'undefined') return
  localStorage.setItem(ROOMS_KEY, JSON.stringify(rooms))
}

function normalizeMemberIds(ids: string[]): AgentId[] {
  const seen = new Set<string>()
  const members: AgentId[] = []
  for (const raw of ids) {
    const id = raw.trim()
    if (!id || id.length > 64 || seen.has(id)) continue
    seen.add(id)
    members.push(id)
    if (members.length >= 50) break
  }
  return members
}

function readBrowserMembers(): Record<string, AgentId[]> {
  if (typeof window === 'undefined') return {}
  const parsed = parse<unknown>(localStorage.getItem(MEMBERS_KEY))
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
  const members: Record<string, AgentId[]> = {}
  for (const [roomId, value] of Object.entries(
    parsed as Record<string, unknown>,
  )) {
    if (!Array.isArray(value)) continue
    members[roomId] = normalizeMemberIds(
      value.filter((id): id is string => typeof id === 'string'),
    )
  }
  return members
}

function writeBrowserMembers(members: Record<string, AgentId[]>): void {
  if (typeof window === 'undefined') return
  localStorage.setItem(MEMBERS_KEY, JSON.stringify(members))
}

type StoredRoomTask = {
  roomId: string
  taskJson: string
  updatedAt: string
}

type StoredRoomRun = {
  roomId: string
  runId: string
  status: string
  taskJson: string
  eventsJson: string
  whiteboardJson: string
  deliverableJson: string | null
  usedTokens: number
  costCny: number
  updatedAt: string
}

type StoredArtifact = {
  runId: string
  title: string
  summary: string
  sectionsJson: string
  filename: string
  createdAt: string
}

export type RoomRunSummary = {
  runId: string
  status: RunStatus
  usedTokens: number
  costCny: number
  updatedAt: string
  messageCount: number
  deliverableTitle: string | null
}

async function tauriCore() {
  return import('@tauri-apps/api/core')
}

function parse<T>(raw: string | null | undefined): T | null {
  if (!raw) return null
  try {
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

function isTaskSpec(value: unknown): value is TaskSpec {
  if (!value || typeof value !== 'object') return false
  const task = value as Partial<TaskSpec>
  return (
    typeof task.title === 'string' &&
    typeof task.goal === 'string' &&
    typeof task.deliverable === 'string' &&
    Array.isArray(task.constraints) &&
    task.constraints.every((item) => typeof item === 'string') &&
    typeof task.budgetTokens === 'number' &&
    Number.isFinite(task.budgetTokens) &&
    task.budgetTokens > 0
  )
}

function isDeliverable(value: unknown): value is Deliverable {
  if (!value || typeof value !== 'object') return false
  const deliverable = value as Partial<Deliverable>
  return (
    typeof deliverable.title === 'string' &&
    typeof deliverable.summary === 'string' &&
    typeof deliverable.filename === 'string' &&
    Array.isArray(deliverable.sections) &&
    deliverable.sections.every(
      (section) =>
        Boolean(section) &&
        typeof section === 'object' &&
        typeof (section as { heading?: unknown }).heading === 'string' &&
        typeof (section as { body?: unknown }).body === 'string',
    )
  )
}

function isStatus(value: unknown): value is RunStatus {
  return (
    value === 'idle' ||
    value === 'running' ||
    value === 'done' ||
    value === 'stopped' ||
    value === 'error'
  )
}

function isMessage(value: unknown): value is ChatMessage {
  if (!value || typeof value !== 'object') return false
  const message = value as Partial<ChatMessage>
  return (
    typeof message.id === 'string' &&
    typeof message.kind === 'string' &&
    ['message', 'phase', 'conductor', 'whiteboard', 'deliverable', 'activity'].includes(
      message.kind,
    )
  )
}

function isWhiteboardItem(value: unknown): value is WhiteboardItem {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<WhiteboardItem>
  return (
    typeof item.id === 'string' &&
    typeof item.text === 'string' &&
    typeof item.author === 'string' &&
    typeof item.category === 'string' &&
    typeof item.time === 'string'
  )
}

export async function listRoomEntries(): Promise<RoomEntry[]> {
  if (!isTauriRuntime()) {
    const rooms = readBrowserRooms()
    return rooms.map((room) => {
      const task = readBrowserTask(room.roomId)
      const run = readBrowserRun(room.roomId)
      const status = run?.status ?? 'idle'
      return {
        id: room.roomId,
        title: room.title,
        template: room.template,
        task,
        status: status === 'running' ? 'stopped' : status,
        updatedAt: run?.updatedAt ?? room.updatedAt,
      }
    })
  }
  const { invoke } = await tauriCore()
  const stored = await invoke<StoredRoomListItem[]>('list_rooms')
  return stored.map((room) => {
    const task = parse<TaskSpec>(room.taskJson)
    const status = isStatus(room.runStatus) ? room.runStatus : 'idle'
    return {
      id: room.roomId,
      title: room.title,
      template: isTemplate(room.template) ? room.template : 'custom',
      task: isTaskSpec(task) ? task : null,
      // A stored "running" run can only belong to a closed session; opening
      // the room converts it to "stopped" and keeps the transcript.
      status: status === 'running' ? 'stopped' : status,
      updatedAt: room.runUpdatedAt ?? room.updatedAt,
    }
  })
}

export async function saveRoomRecord(room: RoomRecord): Promise<void> {
  if (!isTauriRuntime()) {
    const rooms = readBrowserRooms()
    const next = rooms.filter((item) => item.roomId !== room.roomId)
    next.push(room)
    writeBrowserRooms(next)
    return
  }
  const { invoke } = await tauriCore()
  await invoke('save_room', { room })
}

/**
 * Load the invited members for a room. `null` means the room predates the
 * roster and should be seeded from the current model library.
 */
export async function loadRoomMembers(
  roomId: string,
): Promise<AgentId[] | null> {
  if (!isTauriRuntime()) {
    const members = readBrowserMembers()
    return Object.prototype.hasOwnProperty.call(members, roomId)
      ? members[roomId]
      : null
  }
  const { invoke } = await tauriCore()
  const stored = await invoke<string[] | null>('load_room_members', { roomId })
  return Array.isArray(stored) ? normalizeMemberIds(stored) : null
}

/** Persist the invited members for a room. An empty list is meaningful. */
export async function saveRoomMembers(
  roomId: string,
  memberIds: AgentId[],
): Promise<void> {
  const members = normalizeMemberIds(memberIds)
  if (!isTauriRuntime()) {
    writeBrowserMembers({ ...readBrowserMembers(), [roomId]: members })
    return
  }
  const { invoke } = await tauriCore()
  await invoke('save_room_members', { roomId, memberIds: members })
}

async function seedDefaultRooms(): Promise<void> {
  for (const seed of roomSeeds) {
    const now = new Date().toISOString()
    await saveRoomRecord({
      roomId: seed.id,
      title: seed.title,
      template: seed.template,
      createdAt: now,
      updatedAt: now,
    })
    if (!(await loadRoomTask(seed.id))) {
      await saveRoomTask(seed.task, seed.id)
    }
  }
}

/**
 * Drop the demo rooms from earlier builds. A room that was used (has a run)
 * or renamed is left alone; only untouched defaults are removed.
 */
async function removeLegacySeeds(entries: RoomEntry[]): Promise<boolean> {
  let removed = false
  for (const legacy of legacyRoomSeeds) {
    const room = entries.find((entry) => entry.id === legacy.id)
    if (!room || room.title !== legacy.title || room.status !== 'idle') continue
    try {
      const runs = await listRoomRuns(room.id)
      if (runs.length > 0) continue
      await deleteRoomRecord(room.id)
      removed = true
    } catch {
      // Keep the room when it cannot be verified or removed.
    }
  }
  return removed
}

/**
 * Seed the built-in rooms only for an empty database. Rooms the user deletes
 * later stay deleted; an app with no rooms at all falls back to the defaults.
 */
export async function ensureRooms(): Promise<RoomEntry[]> {
  let entries = await listRoomEntries()
  if (await removeLegacySeeds(entries)) {
    entries = await listRoomEntries()
  }
  if (entries.length > 0) return entries
  await seedDefaultRooms()
  return listRoomEntries()
}

/** Rename a room without touching its task or run records. */
export async function renameRoomRecord(
  roomId: string,
  title: string,
): Promise<void> {
  const updatedAt = new Date().toISOString()
  if (!isTauriRuntime()) {
    const rooms = readBrowserRooms()
    const index = rooms.findIndex((room) => room.roomId === roomId)
    if (index < 0) throw new Error('没有找到这个圆桌')
    rooms[index] = { ...rooms[index], title, updatedAt }
    writeBrowserRooms(rooms)
    return
  }
  const { invoke } = await tauriCore()
  await invoke('rename_room', { roomId, title, updatedAt })
}

/** Remove a room together with its task, runs and artifacts. */
export async function deleteRoomRecord(roomId: string): Promise<void> {
  if (!isTauriRuntime()) {
    writeBrowserRooms(
      readBrowserRooms().filter((room) => room.roomId !== roomId),
    )
    localStorage.removeItem(taskKey(roomId))
    localStorage.removeItem(runKey(roomId))
    const members = readBrowserMembers()
    if (Object.prototype.hasOwnProperty.call(members, roomId)) {
      delete members[roomId]
      writeBrowserMembers(members)
    }
    if (roomId === ROOM_ID) {
      localStorage.removeItem(TASK_KEY)
      localStorage.removeItem(RUN_KEY)
    }
    return
  }
  const { invoke } = await tauriCore()
  await invoke('delete_room', { roomId })
}

/** Persist a new room order; ids missing from the list keep their old slot. */
export async function reorderRoomRecords(roomIds: string[]): Promise<void> {
  if (!isTauriRuntime()) {
    const rooms = readBrowserRooms()
    const byId = new Map(rooms.map((room) => [room.roomId, room]))
    const ordered = roomIds
      .map((id) => byId.get(id))
      .filter((room): room is RoomRecord => Boolean(room))
    const rest = rooms.filter((room) => !roomIds.includes(room.roomId))
    writeBrowserRooms([...ordered, ...rest])
    return
  }
  const { invoke } = await tauriCore()
  await invoke('reorder_rooms', { roomIds })
}

function readBrowserTask(roomId: string = ROOM_ID): TaskSpec | null {
  if (typeof window === 'undefined') return null
  const scoped = parse<{ task?: unknown }>(localStorage.getItem(taskKey(roomId)))
  if (isTaskSpec(scoped?.task)) return scoped.task
  if (roomId !== ROOM_ID) return null
  const legacy = parse<{ roomId?: string; task?: unknown }>(
    localStorage.getItem(TASK_KEY),
  )
  if (legacy?.roomId && legacy.roomId !== roomId) return null
  return isTaskSpec(legacy?.task) ? legacy.task : null
}

function readBrowserRun(roomId: string = ROOM_ID): RoomRunSnapshot | null {
  if (typeof window === 'undefined') return null
  const scoped = parse<Partial<RoomRunSnapshot>>(
    localStorage.getItem(runKey(roomId)),
  )
  const legacy =
    roomId === ROOM_ID
      ? parse<Partial<RoomRunSnapshot>>(localStorage.getItem(RUN_KEY))
      : null
  const parsed = scoped ?? legacy
  if (!parsed || !isStatus(parsed.status)) return null
  if (typeof parsed.runId !== 'string' || !isTaskSpec(parsed.task)) return null
  const events = Array.isArray(parsed.events)
    ? parsed.events.filter(isMessage)
    : []
  const whiteboard = Array.isArray(parsed.whiteboard)
    ? parsed.whiteboard.filter(isWhiteboardItem)
    : []
  return {
    runId: parsed.runId,
    status: parsed.status,
    task: parsed.task,
    events,
    whiteboard,
    deliverable: isDeliverable(parsed.deliverable)
      ? parsed.deliverable
      : undefined,
    usedTokens:
      typeof parsed.usedTokens === 'number' && Number.isFinite(parsed.usedTokens)
        ? Math.max(0, parsed.usedTokens)
        : 0,
    costCny:
      typeof parsed.costCny === 'number' && Number.isFinite(parsed.costCny)
        ? Math.max(0, parsed.costCny)
        : 0,
    startedAt:
      typeof parsed.startedAt === 'string'
        ? parsed.startedAt
        : new Date().toISOString(),
    updatedAt:
      typeof parsed.updatedAt === 'string'
        ? parsed.updatedAt
        : new Date().toISOString(),
    phaseIndex:
      typeof parsed.phaseIndex === 'number' && Number.isFinite(parsed.phaseIndex)
        ? parsed.phaseIndex
        : -1,
  }
}

/** Load the edited task definition for a room, if one was saved. */
export async function loadRoomTask(
  roomId = ROOM_ID,
): Promise<TaskSpec | null> {
  if (!isTauriRuntime()) return readBrowserTask(roomId)
  const { invoke } = await tauriCore()
  const stored = await invoke<StoredRoomTask | null>('load_room_task', {
    roomId,
  })
  if (!stored) return null
  const task = parse<TaskSpec>(stored.taskJson)
  return isTaskSpec(task) ? task : null
}

/** Persist the room's task definition. */
export async function saveRoomTask(
  task: TaskSpec,
  roomId = ROOM_ID,
): Promise<void> {
  const updatedAt = new Date().toISOString()
  if (!isTauriRuntime()) {
    localStorage.setItem(
      taskKey(roomId),
      JSON.stringify({ roomId, task, updatedAt }),
    )
    return
  }
  const { invoke } = await tauriCore()
  await invoke('save_room_task', {
    task: { roomId, taskJson: JSON.stringify(task), updatedAt },
  })
}

function fromStored(stored: StoredRoomRun): RoomRunSnapshot | null {
  if (!isStatus(stored.status)) return null
  const task = parse<TaskSpec>(stored.taskJson)
  if (!isTaskSpec(task)) return null
  const events = parse<unknown>(stored.eventsJson)
  const whiteboard = parse<unknown>(stored.whiteboardJson)
  const deliverable = parse<unknown>(stored.deliverableJson)
  return {
    runId: stored.runId,
    status: stored.status,
    task,
    events: Array.isArray(events) ? events.filter(isMessage) : [],
    whiteboard: Array.isArray(whiteboard)
      ? whiteboard.filter(isWhiteboardItem)
      : [],
    deliverable: isDeliverable(deliverable) ? deliverable : undefined,
    usedTokens: Math.max(0, stored.usedTokens),
    costCny: Math.max(0, stored.costCny),
    startedAt: stored.updatedAt,
    updatedAt: stored.updatedAt,
    phaseIndex: -1,
  }
}

/** Load the latest run snapshot for a room. */
export async function loadRoomRun(
  roomId = ROOM_ID,
): Promise<RoomRunSnapshot | null> {
  if (!isTauriRuntime()) return readBrowserRun(roomId)
  const { invoke } = await tauriCore()
  const stored = await invoke<StoredRoomRun | null>('load_room_run', {
    roomId,
  })
  return stored ? fromStored(stored) : null
}

function summaryOf(run: RoomRunSnapshot): RoomRunSummary {
  return {
    runId: run.runId,
    status: run.status,
    usedTokens: run.usedTokens,
    costCny: run.costCny,
    updatedAt: run.updatedAt,
    messageCount: run.events.filter((event) => event.kind === 'message').length,
    deliverableTitle: run.deliverable?.title ?? null,
  }
}

/** List recent runs for the room, newest first. */
export async function listRoomRuns(
  roomId = ROOM_ID,
): Promise<RoomRunSummary[]> {
  if (!isTauriRuntime()) {
    const run = readBrowserRun(roomId)
    return run ? [summaryOf(run)] : []
  }
  const { invoke } = await tauriCore()
  const runs = await invoke<RoomRunSummary[]>('list_room_runs', { roomId })
  return runs
    .filter((run) => isStatus(run.status))
    .map((run) => ({
      ...run,
      usedTokens: Math.max(0, run.usedTokens),
      costCny: Math.max(0, run.costCny),
      messageCount: Math.max(0, run.messageCount),
    }))
}

/** Load one run by id, e.g. a historical run chosen from the list. */
export async function loadRoomRunById(
  runId: string,
): Promise<RoomRunSnapshot | null> {
  if (!isTauriRuntime()) {
    const ids = new Set([
      ...readBrowserRooms().map((room) => room.roomId),
      ...roomSeeds.map((room) => room.id),
    ])
    for (const roomId of ids) {
      const run = readBrowserRun(roomId)
      if (run?.runId === runId) return run
    }
    return null
  }
  const { invoke } = await tauriCore()
  const stored = await invoke<StoredRoomRun | null>('load_room_run_by_id', {
    runId,
  })
  return stored ? fromStored(stored) : null
}

/** Delete a stored run (the latest-run pointer falls back to the next one). */
export async function deleteRoomRun(runId: string): Promise<void> {
  if (!isTauriRuntime()) {
    const ids = new Set([
      ...readBrowserRooms().map((room) => room.roomId),
      ...roomSeeds.map((room) => room.id),
    ])
    for (const roomId of ids) {
      const run = readBrowserRun(roomId)
      if (run?.runId !== runId) continue
      localStorage.removeItem(runKey(roomId))
      if (roomId === ROOM_ID) localStorage.removeItem(RUN_KEY)
      return
    }
    return
  }
  const { invoke } = await tauriCore()
  await invoke('delete_room_run', { runId })
}

/** Upsert a run snapshot (status, events, whiteboard, deliverable, cost). */
export async function saveRoomRun(
  snapshot: RoomRunSnapshot,
  roomId = ROOM_ID,
): Promise<void> {
  if (!isTauriRuntime()) {
    localStorage.setItem(runKey(roomId), JSON.stringify(snapshot))
    return
  }
  const { invoke } = await tauriCore()
  await invoke('save_room_run', {
    run: {
      roomId,
      runId: snapshot.runId,
      status: snapshot.status,
      taskJson: JSON.stringify(snapshot.task),
      eventsJson: JSON.stringify(snapshot.events),
      whiteboardJson: JSON.stringify(snapshot.whiteboard),
      deliverableJson: snapshot.deliverable
        ? JSON.stringify(snapshot.deliverable)
        : null,
      usedTokens: Math.round(snapshot.usedTokens),
      costCny: snapshot.costCny,
      updatedAt: snapshot.updatedAt,
    },
  })
}

/** Store the exported deliverable for a finished run. */
export async function saveRoomArtifact(
  deliverable: Deliverable,
  runId: string,
  createdAt = new Date().toISOString(),
): Promise<void> {
  if (!runId) return
  if (!isTauriRuntime()) return
  const { invoke } = await tauriCore()
  const artifact: StoredArtifact = {
    runId,
    title: deliverable.title,
    summary: deliverable.summary,
    sectionsJson: JSON.stringify(deliverable.sections),
    filename: deliverable.filename,
    createdAt,
  }
  await invoke('save_room_artifact', { artifact })
}
