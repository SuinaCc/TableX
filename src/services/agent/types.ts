/**
 * Phase 3: Agent runtime and task orchestration model.
 *
 * An Agent is an execution instance bound to a member; it is deliberately
 * separate from the Persona identity added in Phase 1. The task state machine
 * here is pure state: no async executor, network call or side effect lives in
 * this module, which keeps transitions testable in the node vitest runtime.
 */

export type AgentStatus = 'idle' | 'running' | 'waiting' | 'completed' | 'failed'

export interface Agent {
  id: string
  memberId: string
  status: AgentStatus
  capabilities: string[]
}

export type TaskStatus =
  | 'pending'
  | 'ready'
  | 'running'
  | 'waiting'
  | 'completed'
  | 'failed'
  | 'cancelled'

export interface AgentTask {
  id: string
  title: string
  description: string
  parentTaskId?: string
  assignedAgentId?: string
  dependencies: string[]
  acceptanceCriteria: string[]
  status: TaskStatus
  result?: string
  error?: string
  createdAt: number
  updatedAt: number
}

export type TaskEvent =
  | { type: 'markReady' }
  | { type: 'start' }
  | { type: 'wait' }
  | { type: 'resume' }
  | { type: 'complete'; result?: string }
  | { type: 'fail'; error: string }
  | { type: 'cancel' }
