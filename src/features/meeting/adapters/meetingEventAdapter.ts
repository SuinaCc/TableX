import type { ChatMessage, MessageKind } from '../../../types'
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
