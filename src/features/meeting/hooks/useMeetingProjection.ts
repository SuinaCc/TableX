import { useMemo } from 'react'
import { useAppStore } from '../../../stores/useAppStore'
import { useRuntimeStore, type RuntimeState } from '../../../stores/useRuntimeStore'
import { buildTimeline } from '../adapters/meetingEventAdapter'
import { projectScoped } from '../adapters/runtimeProjection'
import type { MeetingEventViewModel, ScopedRecord } from '../types'

export interface MeetingProjection {
  events: MeetingEventViewModel[]
  scopedPositions: ScopedRecord[]
  scopedDisagreements: ScopedRecord[]
  scopedDecisions: ScopedRecord[]
}

/**
 * Combine the current room's messages with only the Runtime records that
 * carry a reliable room/run scope. Stores are subscribed selectively;
 * unrelated Runtime updates do not recompute the whole meeting view.
 */
export function useMeetingProjection(roomId: string, runId?: string): MeetingProjection {
  const messages = useAppStore((state) => state.messages)
  const positions = useRuntimeStore((state: RuntimeState) => state.positions)
  const disagreements = useRuntimeStore((state: RuntimeState) => state.disagreements)
  const decisions = useRuntimeStore((state: RuntimeState) => state.decisions)

  const events = useMemo(
    () => buildTimeline(messages, roomId, runId),
    [messages, roomId, runId],
  )
  const scopedPositions = useMemo(
    () => projectScoped(positions, roomId, runId),
    [positions, roomId, runId],
  )
  const scopedDisagreements = useMemo(
    () => projectScoped(disagreements, roomId, runId),
    [disagreements, roomId, runId],
  )
  const scopedDecisions = useMemo(
    () => projectScoped(decisions, roomId, runId),
    [decisions, roomId, runId],
  )

  return { events, scopedPositions, scopedDisagreements, scopedDecisions }
}
