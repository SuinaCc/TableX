import { Check } from 'lucide-react'
import type { CSSProperties } from 'react'
import { SPEAKERS_LABEL } from '../../../data/agenda'
import { useAppStore } from '../../../stores/useAppStore'
import type { Agenda, RunStatus } from '../../../types'
import { agendaStepStates } from '../utils/agendaRail'

interface AgendaRailProps {
  agenda: Agenda
  phaseIndex: number
  runStatus: RunStatus
}

function stepStateLabel(state: string, runStatus: RunStatus): string {
  if (state === 'done') return '已完成'
  if (state === 'now') return '进行中'
  if (state === 'paused') return runStatus === 'error' ? '已中断' : '已暂停'
  return '待开始'
}

/** Four-step agenda rail: the primary anchor for "where are we now". */
export function AgendaRail({ agenda, phaseIndex, runStatus }: AgendaRailProps) {
  const rounds = agenda.rounds
  if (rounds.length === 0) return null
  const states = agendaStepStates(rounds.length, phaseIndex, runStatus)
  const current =
    phaseIndex >= 0 && rounds[phaseIndex] ? rounds[phaseIndex].title : '未开始'

  return (
    <div
      className="agenda-rail"
      aria-label={`议程进度：当前 ${current}`}
      style={{ '--rail-count': rounds.length } as CSSProperties}
    >
      {rounds.map((round, index) => {
        const state = states[index]
        const stateLabel = stepStateLabel(state, runStatus)
        return (
          <div key={round.id} className={`rail-step is-${state}`}>
            <div className="rail-node" aria-hidden="true">
              {state === 'done' ? (
                <Check size={12} strokeWidth={2.4} />
              ) : state === 'now' ? null : (
                index + 1
              )}
            </div>
            <div className="rail-title">{round.title}</div>
            <div className="rail-sub">
              {stateLabel} · {SPEAKERS_LABEL[round.speakers]}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/** Connected rail reading the real agenda, phase index and run status. */
export function ConnectedAgendaRail() {
  const agenda = useAppStore((state) => state.agenda)
  const phaseIndex = useAppStore((state) => state.phaseIndex)
  const runStatus = useAppStore((state) => state.runStatus)
  return (
    <AgendaRail agenda={agenda} phaseIndex={phaseIndex} runStatus={runStatus} />
  )
}
