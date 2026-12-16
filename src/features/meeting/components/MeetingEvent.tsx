import type { MeetingEventViewModel } from '../types'
import { DecisionCard } from './DecisionCard'
import { DisagreementCard } from './DisagreementCard'
import { ExpertMessage } from './ExpertMessage'
import { HostMessage } from './HostMessage'
import { PositionCard } from './PositionCard'

/** Render one timeline event by its view-model type. */
export function MeetingEvent({ event }: { event: MeetingEventViewModel }) {
  switch (event.type) {
    case 'position':
      return <PositionCard event={event} />
    case 'disagreement':
      return <DisagreementCard event={event} />
    case 'decision':
      return <DecisionCard event={event} />
    case 'phase':
      return <div className="timeline-phase">{event.title ?? event.content}</div>
    case 'activity':
      return <div className="timeline-activity">{event.content}</div>
    case 'system':
      return <div className="timeline-system">{event.content}</div>
    default:
      return event.authorId === 'host' ? <HostMessage event={event} /> : <ExpertMessage event={event} />
  }
}
