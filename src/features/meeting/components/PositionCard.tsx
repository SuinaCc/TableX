import type { MeetingEventViewModel } from '../types'

/** Structured view for a recorded expert position in the timeline. */
export function PositionCard({ event }: { event: MeetingEventViewModel }) {
  return (
    <article className="timeline-card is-position">
      <div className="timeline-card-title">{event.title ?? '观点'}</div>
      <div className="timeline-card-body">{event.content}</div>
      {event.sourceId ? <div className="timeline-card-source">来源 {event.sourceId}</div> : null}
    </article>
  )
}
