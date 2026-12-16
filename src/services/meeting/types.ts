/**
 * Phase 2: structured meeting model for the roundtable runtime.
 *
 * These types extend the existing `RoundtableEvent` stream without replacing
 * it: `roundtable.ts` keeps its current agenda-driven flow, while discussion
 * positions, disagreements and decisions are recorded as first-class data.
 */

export type MeetingEvent =
  | { type: 'member_started'; memberId: string }
  | { type: 'member_message'; memberId: string; content: string }
  | { type: 'member_question'; memberId: string; targetId: string }
  | { type: 'member_challenge'; memberId: string; targetId: string }
  | { type: 'decision_proposed'; content: string }
  | { type: 'decision_accepted'; decisionId: string }
  | { type: 'meeting_completed' }
  | { type: 'meeting_failed'; error: string }

export type DisagreementStatus = 'open' | 'resolved' | 'unresolved'

/** A member's stated position on one topic, with supporting evidence. */
export interface DiscussionPosition {
  id: string
  memberId: string
  topic: string
  position: string
  evidence: string[]
  confidence?: number
  /** Meeting scope; absent means not yet tied to a room/run. */
  roomId?: string
  runId?: string
}

/** A recorded conflict between two or more positions on the same topic. */
export interface Disagreement {
  id: string
  topic: string
  positions: string[]
  status: DisagreementStatus
  resolution?: string
  roomId?: string
  runId?: string
}

/** Structured host decision; unresolved issues are preserved instead of forced consensus. */
export interface MeetingDecision {
  id: string
  summary: string
  acceptedPositions: string[]
  rejectedPositions: string[]
  unresolvedIssues: string[]
  actionItems: string[]
  roomId?: string
  runId?: string
}
