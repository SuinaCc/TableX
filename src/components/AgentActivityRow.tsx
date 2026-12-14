import {
  ArrowRight,
  Check,
  Loader2,
  PenLine,
  Search,
  ShieldCheck,
  Wrench,
} from 'lucide-react'
import type { CSSProperties } from 'react'
import { getAgent } from '../data/cast'
import { useAppStore } from '../stores/useAppStore'
import type { AgentActivity } from '../types'
import { Avatar } from './Avatar'

function ActivityIcon({ activity }: { activity: AgentActivity }) {
  if (activity.kind === 'search') return <Search size={11} />
  if (activity.kind === 'write') return <PenLine size={11} />
  if (activity.kind === 'check') return <ShieldCheck size={11} />
  if (activity.kind === 'handoff') return <ArrowRight size={11} />
  return <Wrench size={11} />
}

export function AgentActivityRow({
  activity,
  running = false,
}: {
  activity: AgentActivity
  running?: boolean
}) {
  const setInspectorOpen = useAppStore((state) => state.setInspectorOpen)
  const setInspectorTab = useAppStore((state) => state.setInspectorTab)
  const agent = getAgent(activity.agent)

  const openTrace = (): void => {
    setInspectorOpen(true)
    setInspectorTab('trace')
  }

  if (activity.kind === 'handoff' && activity.to) {
    const target = getAgent(activity.to)
    return (
      <button
        type="button"
        className="handoff-row"
        onClick={openTrace}
        title="在运行轨迹中查看"
      >
        <span className="handoff-side">
          <Avatar author={activity.agent} size="xs" />
          <span>{agent.name}</span>
        </span>
        <ArrowRight size={12} className="handoff-arrow" />
        <span className="handoff-side">
          <Avatar author={activity.to} size="xs" />
          <span>{target.name}</span>
        </span>
        <span className="handoff-title">{activity.title}</span>
      </button>
    )
  }

  return (
    <button
      type="button"
      className={`activity-row ${running ? 'is-running' : ''}`}
      onClick={openTrace}
      title="在运行轨迹中查看"
      style={{ '--agent-color': agent.color } as CSSProperties}
    >
      <span className="activity-icon">
        <ActivityIcon activity={activity} />
      </span>
      <span className="activity-copy">
        <span className="activity-line">
          <span className="activity-agent">{agent.name}</span>
          <span className="activity-title">{activity.title}</span>
          {activity.detail ? (
            <span className="activity-detail">{activity.detail}</span>
          ) : null}
        </span>
        <span className="activity-meta">
          {running ? (
            <>
              <Loader2 size={9} className="spin" />
              运行中
            </>
          ) : (
            <>
              <Check size={9} />
              已完成
            </>
          )}
          {activity.duration ? (
            <span className="activity-duration">{activity.duration}</span>
          ) : null}
        </span>
      </span>
      {running ? <span className="activity-scan" aria-hidden="true" /> : null}
    </button>
  )
}
