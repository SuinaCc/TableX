import type { MeetingEventViewModel } from '../types'
import { MeetingEvent } from './MeetingEvent'

/** Continuous meeting timeline: messages, phases, structured events and deliverables. */
export function MeetingTimeline({ events }: { events: MeetingEventViewModel[] }) {
  if (events.length === 0) return null

  const lastIndex = events.length - 1

  return (
    <div className="meeting-timeline" role="log" aria-live="polite">
      {events.map((event, index) => (
        <MeetingEvent key={event.id} event={event} isLast={index === lastIndex} />
      ))}
    </div>
  )
}
