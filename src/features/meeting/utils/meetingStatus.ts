import type { RunStatus } from '../../../types'
import type { MeetingDisplayStatus } from '../types'

export interface MeetingStatusInput {
  runStatus: RunStatus
  /** True only when a real business signal says the meeting awaits user input. */
  waitingForInput?: boolean
}

/**
 * Derive a display status from the existing RunStatus. This mapping never
 * creates a new underlying state machine: `waiting` is a view-only refinement
 * of `running`, and unknown business signals must not be synthesized.
 */
export function deriveMeetingStatus(input: MeetingStatusInput): MeetingDisplayStatus {
  switch (input.runStatus) {
    case 'idle':
      return 'idle'
    case 'running':
      return input.waitingForInput ? 'waiting' : 'discussing'
    case 'done':
      return 'done'
    case 'stopped':
      return 'stopped'
    case 'error':
      return 'error'
  }
}

/** Terminal display states that no longer progress on their own. */
export function isTerminalStatus(status: MeetingDisplayStatus): boolean {
  return status === 'done' || status === 'stopped' || status === 'error'
}
