/** Member id. Built-ins use `claude` / `gpt` / `gemini`; added models use `m-*`. */
export type AgentId = string
export type AuthorId = AgentId | 'you'
export type MentionTarget = AuthorId | 'all'

export type AuthorProfile = {
  name: string
  avatar: string
  color: string
  gradient: string
}

export type Agent = AuthorProfile & {
  id: AgentId
  model: string
  role: string
  tagline: string
}

export type WhiteboardCategory = '目标' | '约束' | '决策' | '分歧' | '待办'

export type WhiteboardItem = {
  id: string
  category: WhiteboardCategory
  text: string
  author: AuthorId
  time: string
}

export type MessageKind =
  | 'message'
  | 'phase'
  | 'conductor'
  | 'whiteboard'
  | 'deliverable'
  | 'activity'

export type AgentActivityKind =
  | 'tool'
  | 'search'
  | 'write'
  | 'check'
  | 'handoff'

export type AgentActivity = {
  id: string
  agent: AgentId
  kind: AgentActivityKind
  title: string
  detail?: string
  duration?: string
  time: string
  to?: AgentId
}

export type ChatMessage = {
  id: string
  kind: MessageKind
  author?: AuthorId
  text?: string
  time?: string
  replyTo?: AuthorId
  replyToId?: string
  quote?: string
  phase?: { round: string; title: string }
  whiteboard?: WhiteboardItem
  activity?: AgentActivity
  /** Visual emphasis for system narration; 'error' marks failure notes. */
  tone?: 'error'
}

export type Phase = {
  round: string
  title: string
}

/** Who speaks in one agenda round. */
export type AgendaSpeakers = 'host' | 'all' | 'selected'

/** One configurable round of a roundtable. */
export type AgendaRound = {
  id: string
  title: string
  instruction: string
  speakers: AgendaSpeakers
  /** Member ids used when speakers === 'selected'. */
  targets: AgentId[]
  /** The round whose output is parsed into the final deliverable. */
  deliver: boolean
}

/** A room's editable discussion agenda, stored per room. */
export type Agenda = {
  version: 1
  rounds: AgendaRound[]
}

export type TaskSpec = {
  title: string
  goal: string
  deliverable: string
  constraints: string[]
  budgetTokens: number
}

export type Deliverable = {
  title: string
  summary: string
  sections: { heading: string; body: string }[]
  filename: string
}

export type RunStatus = 'idle' | 'running' | 'done' | 'stopped' | 'error'

export type RoomTemplate = 'product' | 'code' | 'reading' | 'custom'

export type RoomEntry = {
  id: string
  title: string
  template: RoomTemplate
  task: TaskSpec | null
  status: RunStatus
  updatedAt: string | null
}

export type RoomRunSnapshot = {
  runId: string
  status: RunStatus
  task: TaskSpec
  events: ChatMessage[]
  whiteboard: WhiteboardItem[]
  deliverable?: Deliverable
  usedTokens: number
  costCny: number
  startedAt: string
  updatedAt: string
  phaseIndex: number
}

export type ThemeMode = 'system' | 'light' | 'dark'
export type SettingsCategory = 'appearance' | 'models' | 'startup' | 'usage'
export type InspectorTab =
  | 'overview'
  | 'task'
  | 'trace'
  | 'whiteboard'
  | 'deliverable'
  | 'history'

export type View =
  | { kind: 'room'; id: string }
  | { kind: 'private'; agentId: AgentId }

export type Toast = { id: string; message: string }

export type RoomSummary = {
  id: string
  kind: 'room' | 'private'
  title: string
  subtitle: string
  time: string
  agentId?: AgentId
  status?: 'active' | 'idle' | 'done'
  unread?: number
}
