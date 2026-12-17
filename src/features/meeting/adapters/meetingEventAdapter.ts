import type { ChatMessage, MessageKind } from '../../../types'
import type {
  Disagreement,
  DiscussionPosition,
  MeetingDecision,
} from '../../../services/meeting/types'
import type { MeetingEventViewModel, MeetingEventType } from '../types'

const KIND_TO_EVENT: Record<MessageKind, MeetingEventType> = {
  message: 'message',
  phase: 'phase',
  activity: 'activity',
  conductor: 'system',
  whiteboard: 'system',
  deliverable: 'decision',
}

/**
 * Convert an existing ChatMessage into a timeline view model. The original
 * message id and reply reference are preserved as `sourceId` for citation
 * jumps; no reference relation is invented when a message has none.
 */
export function chatMessageToEvent(
  message: ChatMessage,
  roomId: string,
  runId?: string,
  timestamp: number = Date.now(),
): MeetingEventViewModel | null {
  if (!message.id) return null

  return {
    id: message.id,
    type: KIND_TO_EVENT[message.kind],
    roomId,
    ...(runId ? { runId } : {}),
    timestamp,
    authorId: message.author,
    title: message.phase?.title,
    content: message.text ?? message.activity?.title,
    sourceId: message.replyToId ?? message.id,
    status: message.activity?.kind,
    raw: message,
  }
}

/** Build the ordered timeline for a room from its current messages. */
export function buildTimeline(
  messages: ChatMessage[],
  roomId: string,
  runId?: string,
  timestamp: number = Date.now(),
): MeetingEventViewModel[] {
  return messages
    .map((message) => chatMessageToEvent(message, roomId, runId, timestamp))
    .filter((event): event is MeetingEventViewModel => event !== null)
}

/**
 * Project real, scoped Runtime records into structured timeline events. Each
 * record keeps its id as `sourceId` for traceability. Records are supplied by
 * the caller only after scope filtering, so nothing is invented here.
 *
 * Structured events carry no synthetic timestamp of their own; callers append
 * them after the message stream, where conclusions belong.
 */
export function structuredEvents(
  positions: DiscussionPosition[],
  disagreements: Disagreement[],
  decisions: MeetingDecision[],
): MeetingEventViewModel[] {
  const positionEvents: MeetingEventViewModel[] = positions.map((item) => ({
    id: `position:${item.id}`,
    type: 'position',
    roomId: item.roomId ?? '',
    ...(item.runId ? { runId: item.runId } : {}),
    timestamp: 0,
    title: item.topic,
    content: item.position,
    status: item.confidence === undefined ? undefined : String(item.confidence),
    sourceId: item.id,
  }))

  const disagreementEvents: MeetingEventViewModel[] = disagreements.map((item) => ({
    id: `disagreement:${item.id}`,
    type: 'disagreement',
    roomId: item.roomId ?? '',
    ...(item.runId ? { runId: item.runId } : {}),
    timestamp: 0,
    title: item.topic,
    content: item.resolution,
    status: item.status,
    sourceId: item.id,
  }))

  const decisionEvents: MeetingEventViewModel[] = decisions.map((item) => ({
    id: `decision:${item.id}`,
    type: 'decision',
    roomId: item.roomId ?? '',
    ...(item.runId ? { runId: item.runId } : {}),
    timestamp: 0,
    title: '主持人决议',
    content: item.summary,
    sourceId: item.id,
  }))

  return [...positionEvents, ...disagreementEvents, ...decisionEvents]
}
