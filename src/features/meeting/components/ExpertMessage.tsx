import type { MeetingEventViewModel } from '../types'

/** Expert speaker row; identity and content stay the primary reading focus. */
export function ExpertMessage({ event }: { event: MeetingEventViewModel }) {
  return (
    <article className="timeline-message is-expert" data-author={event.authorId}>
      <div className="timeline-message-author">{event.authorId ?? '专家'}</div>
      <div className="timeline-message-body">{event.content}</div>
    </article>
  )
}
