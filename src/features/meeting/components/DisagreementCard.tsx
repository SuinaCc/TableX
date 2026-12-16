import type { MeetingEventViewModel } from '../types'

/** Structured view for a recorded disagreement and its focus topic. */
export function DisagreementCard({ event }: { event: MeetingEventViewModel }) {
  return (
    <article className="timeline-card is-disagreement">
      <div className="timeline-card-title">{event.title ?? '分歧'}</div>
      <div className="timeline-card-body">{event.content}</div>
      {event.status ? <div className="timeline-card-status">{event.status}</div> : null}
      {event.sourceId ? <div className="timeline-card-source">来源 {event.sourceId}</div> : null}
    </article>
  )
}
