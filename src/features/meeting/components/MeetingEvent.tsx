import { t } from '../../../i18n/zh'
import { useAppStore } from '../../../stores/useAppStore'
import { useProviderStore } from '../../../stores/useProviderStore'
import { AgentActivityRow } from '../../../components/AgentActivityRow'
import { ConductorNote } from '../../../components/ConductorNote'
import { DeliverableCard } from '../../../components/DeliverableCard'
import { MessageRow } from '../../../components/MessageRow'
import { PhaseDivider } from '../../../components/PhaseDivider'
import { WhiteboardEvent } from '../../../components/WhiteboardEvent'
import type { MeetingEventViewModel } from '../types'
import { DecisionCard } from './DecisionCard'
import { DisagreementCard } from './DisagreementCard'
import { PositionCard } from './PositionCard'

interface MeetingEventProps {
  event: MeetingEventViewModel
  /** True only for the last item, so a live activity row can show its spinner. */
  isLast?: boolean
}

/**
 * Render one timeline event by delegating to the real rich row component that
 * owns its interactions (reply jumps, copy, activity icons, board links and
 * deliverable exports). Structured events without a raw message come only from
 * scoped Runtime records and are never synthesized.
 */
export function MeetingEvent({ event, isLast = false }: MeetingEventProps) {
  const playing = useAppStore((state) => state.playing)
  const streamingMessageId = useAppStore((state) => state.streamingMessageId)
  const configs = useProviderStore((state) => state.configs)

  const raw = event.raw
  if (raw) {
    switch (raw.kind) {
      case 'phase':
        return raw.phase ? (
          <div className="timeline-item is-phase">
            <PhaseDivider round={raw.phase.round} title={raw.phase.title} />
          </div>
        ) : null
      case 'activity':
        return raw.activity ? (
          <div className="timeline-item is-activity">
            <AgentActivityRow activity={raw.activity} running={isLast && playing} />
          </div>
        ) : null
      case 'conductor':
        return raw.text ? (
          <div className="timeline-item is-conductor">
            <ConductorNote text={raw.text} tone={raw.tone} />
          </div>
        ) : null
      case 'whiteboard':
        return raw.whiteboard ? (
          <div className="timeline-item is-whiteboard">
            <WhiteboardEvent item={raw.whiteboard} />
          </div>
        ) : null
      case 'deliverable':
        return (
          <div className="timeline-item is-deliverable">
            <DeliverableCard />
          </div>
        )
      case 'message': {
        const author = raw.author ?? 'you'
        const config = author !== 'you' ? configs[author] : undefined
        const modelLabel = config
          ? config.mode === 'web'
            ? t('private.webBadge')
            : config.model || undefined
          : undefined
        return (
          <div className="timeline-item is-message" data-author={author}>
            <MessageRow
              message={raw}
              streaming={raw.id === streamingMessageId}
              modelLabel={modelLabel}
            />
          </div>
        )
      }
      default:
        return null
    }
  }

  // Structured events: only rendered when a real scoped Runtime record exists.
  switch (event.type) {
    case 'position':
      return (
        <div className="timeline-item is-position">
          <PositionCard event={event} />
        </div>
      )
    case 'disagreement':
      return (
        <div className="timeline-item is-disagreement">
          <DisagreementCard event={event} />
        </div>
      )
    case 'decision':
      return (
        <div className="timeline-item is-decision">
          <DecisionCard event={event} />
        </div>
      )
    default:
      return null
  }
}
