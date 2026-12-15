import type { AgentTask, TaskEvent, TaskStatus } from './types'

function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

const TRANSITIONS: Record<TaskStatus, Partial<Record<TaskEvent['type'], TaskStatus>>> = {
  pending: { markReady: 'ready', cancel: 'cancelled' },
  ready: { start: 'running', cancel: 'cancelled' },
  running: { wait: 'waiting', complete: 'completed', fail: 'failed', cancel: 'cancelled' },
  waiting: { resume: 'running', fail: 'failed', cancel: 'cancelled' },
  failed: { resume: 'pending', cancel: 'cancelled' },
  completed: {},
  cancelled: {},
}

export function isTerminal(status: TaskStatus): boolean {
  return status === 'completed' || status === 'cancelled'
}

export interface TaskDraft {
  title: string
  description: string
  parentTaskId?: string
  assignedAgentId?: string
  dependencies?: string[]
  acceptanceCriteria?: string[]
}

export function createTask(draft: TaskDraft, now: number = Date.now()): AgentTask {
  const dependencies = Array.from(new Set((draft.dependencies ?? []).filter(Boolean)))
  const acceptanceCriteria = Array.from(new Set((draft.acceptanceCriteria ?? []).filter(Boolean)))
  return {
    id: uid(),
    title: draft.title.trim(),
    description: draft.description.trim(),
    ...(draft.parentTaskId ? { parentTaskId: draft.parentTaskId } : {}),
    ...(draft.assignedAgentId ? { assignedAgentId: draft.assignedAgentId } : {}),
    dependencies,
    acceptanceCriteria,
    status: 'pending',
    createdAt: now,
    updatedAt: now,
  }
}

export interface TransitionResult {
  task: AgentTask
  ok: boolean
  reason?: string
}

/** Apply a lifecycle event; invalid transitions are rejected without mutating state. */
export function applyTaskEvent(task: AgentTask, event: TaskEvent, now: number = Date.now()): TransitionResult {
  const target = TRANSITIONS[task.status][event.type]
  if (!target) {
    return {
      task,
      ok: false,
      reason: `cannot ${event.type} a task in status ${task.status}`,
    }
  }

  const next: AgentTask = {
    ...task,
    status: target,
    updatedAt: now,
  }

  switch (event.type) {
    case 'complete':
      next.result = event.result?.trim() || undefined
      next.error = undefined
      break
    case 'fail':
      next.error = event.error.trim() || 'unknown error'
      next.result = undefined
      break
    case 'cancel':
      next.result = undefined
      break
    default:
      break
  }

  return { task: next, ok: true }
}

/** True when every dependency has reached the completed terminal state. */
export function dependenciesSatisfied(task: AgentTask, all: AgentTask[]): boolean {
  if (task.dependencies.length === 0) return true
  const byId = new Map(all.map((item) => [item.id, item]))
  return task.dependencies.every((depId) => byId.get(depId)?.status === 'completed')
}

/** Tasks that are pending/ready and whose dependencies are completed. */
export function selectReadyTasks(tasks: AgentTask[]): AgentTask[] {
  return tasks.filter(
    (task) =>
      (task.status === 'pending' || task.status === 'ready') &&
      dependenciesSatisfied(task, tasks),
  )
}

/**
 * Structured delegation: create a subtask bound to a parent task and an
 * assigned Agent. Delegation goes through this explicit record instead of
 * free-form text between members.
 */
export function delegateTask(
  parent: AgentTask,
  agentId: string,
  draft: TaskDraft,
  now: number = Date.now(),
): AgentTask {
  return createTask(
    {
      ...draft,
      parentTaskId: parent.id,
      assignedAgentId: agentId,
    },
    now,
  )
}

/** Detect a parent/child cycle over the whole task tree. */
export function hasCycle(tasks: AgentTask[]): boolean {
  const children = new Map<string, string[]>()
  for (const task of tasks) {
    if (!task.parentTaskId) continue
    const list = children.get(task.parentTaskId) ?? []
    list.push(task.id)
    children.set(task.parentTaskId, list)
  }

  const visiting = new Set<string>()
  const visited = new Set<string>()

  const dfs = (id: string): boolean => {
    if (visiting.has(id)) return true
    if (visited.has(id)) return false
    visiting.add(id)
    for (const child of children.get(id) ?? []) {
      if (dfs(child)) return true
    }
    visiting.delete(id)
    visited.add(id)
    return false
  }

  return tasks.some((task) => dfs(task.id))
}
