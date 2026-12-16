import type { MeetingEventViewModel } from '../types'
import { MeetingEvent } from './MeetingEvent'

/** Continuous meeting timeline: messages, phases, positions, disagreements and decisions. */
export function MeetingTimeline({ events }: { events: MeetingEventViewModel[] }) {
  if (events.length === 0) return null

  return (
    <div className="meeting-timeline">
      {events.map((event) => (
        <MeetingEvent key={event.id} event={event} />
      ))}
    </div>
  )
}
