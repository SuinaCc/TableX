import type { MeetingEventViewModel } from '../types'

/** Host speaker row, visually distinguished from expert messages. */
export function HostMessage({ event }: { event: MeetingEventViewModel }) {
  return (
    <article className="timeline-message is-host" data-author={event.authorId}>
      <div className="timeline-message-author">主持人</div>
      <div className="timeline-message-body">{event.content}</div>
    </article>
  )
}
