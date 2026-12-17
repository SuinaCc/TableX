import type { ChatMessage, RunStatus } from '../../types'

/**
 * Sprint 1: meeting timeline view-model types.
 *
 * These are UI presentation types only; they do not replace the existing
 * ChatMessage / runtime business models. Every view event keeps its source
 * entity id so references remain traceable back to the original message.
 */

export type MeetingEventType =
  | 'message'
  | 'phase'
  | 'activity'
  | 'position'
  | 'disagreement'
  | 'decision'
  | 'system'

export interface MeetingEventViewModel {
  id: string
  type: MeetingEventType
  roomId: string
  runId?: string
  timestamp: number
  authorId?: string
  title?: string
  content?: string
  /** Original entity id used for citation jumps; never synthesized. */
  sourceId?: string
  status?: string
  /** Original message, kept so the timeline can delegate to the real rich
   * row components (reply jumps, copy, activity icons, board links). */
  raw?: ChatMessage
}

/** Records that may be tied to a meeting scope; missing scope means unscoped. */
export interface ScopedRecord {
  roomId?: string
  runId?: string
}

/** Derived display status; the underlying RunStatus state machine is unchanged. */
export type MeetingDisplayStatus =
  | 'idle'
  | 'discussing'
  | 'waiting'
  | 'done'
  | 'stopped'
  | 'error'

export type { RunStatus }
