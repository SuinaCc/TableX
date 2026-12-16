import { describe, expect, it } from 'vitest'
import type { ChatMessage } from '../../../types'
import { buildTimeline, chatMessageToEvent } from './meetingEventAdapter'

function message(overrides: Partial<ChatMessage>): ChatMessage {
  return {
    id: 'msg-1',
    kind: 'message',
    author: 'claude',
    text: '本地优先',
    ...overrides,
  }
}

describe('meeting event adapter', () => {
  it('maps a member message and preserves source reference', () => {
    const event = chatMessageToEvent(
      message({ replyToId: 'msg-0' }),
      'room-1',
      'run-1',
      1000,
    )

    expect(event).toMatchObject({
      id: 'msg-1',
      type: 'message',
      roomId: 'room-1',
      runId: 'run-1',
      authorId: 'claude',
      sourceId: 'msg-0',
      timestamp: 1000,
    })
  })

  it('falls back to the message id as sourceId without a reply reference', () => {
    const event = chatMessageToEvent(message({ replyToId: undefined }), 'room-1')
    expect(event?.sourceId).toBe('msg-1')
  })

  it('maps phase, activity, conductor, whiteboard and deliverable kinds', () => {
    const events = buildTimeline(
      [
        message({ id: 'p', kind: 'phase', phase: { round: '1', title: '现状梳理' } }),
        message({ id: 'act', kind: 'activity', activity: { id: 'act', agent: 'gpt', kind: 'tool', title: '读取文件', time: '10:00' } }),
        message({ id: 'cond', kind: 'conductor', text: '进入下一轮' }),
        message({ id: 'wb', kind: 'whiteboard' }),
        message({ id: 'del', kind: 'deliverable' }),
      ],
      'room-1',
      undefined,
      1000,
    )

    expect(events.map((event) => event.type)).toEqual([
      'phase',
      'activity',
      'system',
      'system',
      'decision',
    ])
    expect(events[0].title).toBe('现状梳理')
    expect(events[1].status).toBe('tool')
  })

  it('returns null for a message without an id', () => {
    expect(chatMessageToEvent(message({ id: '' }), 'room-1')).toBeNull()
  })
})
