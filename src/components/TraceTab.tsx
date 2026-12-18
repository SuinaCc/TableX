import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ChevronRight,
  FileText,
  ListTree,
  Loader2,
  MessagesSquare,
  PenLine,
  Search,
  ShieldCheck,
  Sparkles,
  StickyNote,
  Timer,
  User,
  Wrench,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { CSSProperties } from 'react'
import { getAgent } from '../data/cast'
import { t } from '../i18n/zh'
import { useAppStore } from '../stores/useAppStore'
import type { AgentActivity, ChatMessage } from '../types'

function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

const activityIcon: Record<AgentActivity['kind'], LucideIcon> = {
  tool: Wrench,
  search: Search,
  write: PenLine,
  check: ShieldCheck,
  handoff: ArrowRight,
}

const activityLabel: Record<AgentActivity['kind'], string> = {
  tool: t('trace.kind.tool'),
  search: t('trace.kind.search'),
  write: t('trace.kind.write'),
  check: t('trace.kind.check'),
  handoff: t('trace.kind.handoff'),
}

type TraceItem = {
  id: string
  Icon: LucideIcon
  kind:
    | 'phase'
    | 'activity'
    | 'handoff'
    | 'whiteboard'
    | 'deliverable'
    | 'message'
    | 'conductor'
  label: string
  title: string
  detail?: string
  meta?: string
  color?: string
  time?: string
  onClick?: () => void
}

function preview(text: string, limit = 86): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > limit ? `${flat.slice(0, limit)}…` : flat
}

export function TraceTab() {
  const messages = useAppStore((state) => state.messages)
  const phaseIndex = useAppStore((state) => state.phaseIndex)
  const agendaRounds = useAppStore((state) => state.agenda.rounds.length)
  const budgetUsed = useAppStore((state) => state.budgetUsed)
  const runElapsed = useAppStore((state) => state.runElapsed)
  const playing = useAppStore((state) => state.playing)
  const task = useAppStore((state) => state.taskSpec)
  const runStatus = useAppStore((state) => state.runStatus)
  const runCost = useAppStore((state) => state.runCost)
  const setInspectorTab = useAppStore((state) => state.setInspectorTab)

  const status = (
    runStatus === 'running'
      ? 'running'
      : runStatus === 'done'
        ? 'done'
        : runStatus === 'idle'
          ? 'idle'
          : 'paused'
  ) as 'done' | 'running' | 'paused' | 'idle'
  const statusLabel =
    runStatus === 'stopped'
      ? '已停止'
      : runStatus === 'error'
        ? '运行出错'
        : status === 'done'
          ? t('trace.status.done')
          : status === 'running'
            ? t('trace.status.running')
            : status === 'paused'
              ? t('trace.status.paused')
              : t('trace.status.idle')

  const activities = messages
    .map((message) => message.activity)
    .filter((activity): activity is AgentActivity => Boolean(activity))
  const toolCalls = activities.filter(
    (activity) => activity.kind !== 'handoff',
  ).length
  const handoffs = activities.filter(
    (activity) => activity.kind === 'handoff',
  ).length
  const progress = Math.min(100, (budgetUsed / task.budgetTokens) * 100)
  const cost = runCost > 0 ? `¥${runCost.toFixed(2)}` : '—'

  const items: TraceItem[] = messages.map((message: ChatMessage): TraceItem => {
    const time = message.time
    if (message.kind === 'phase' && message.phase) {
      return {
        id: message.id,
        Icon: ListTree,
        kind: 'phase',
        label: t('trace.kind.phase'),
        title: `${message.phase.round} · ${message.phase.title}`,
        time,
      }
    }
    if (message.kind === 'activity' && message.activity) {
      const activity = message.activity
      const agent = getAgent(activity.agent)
      const Icon = activityIcon[activity.kind]
      if (activity.kind === 'handoff' && activity.to) {
        const target = getAgent(activity.to)
        return {
          id: message.id,
          Icon,
          kind: 'handoff',
          label: t('trace.kind.handoff'),
          title: `${agent.name} → ${target.name}`,
          detail: activity.title,
          meta: activity.duration,
          color: target.color,
          time,
        }
      }
      return {
        id: message.id,
        Icon,
        kind: 'activity',
        label: activityLabel[activity.kind],
        title: activity.title,
        detail: activity.detail,
        meta: `${agent.name}${activity.duration ? ` · ${activity.duration}` : ''}`,
        color: agent.color,
        time,
      }
    }
    if (message.kind === 'whiteboard' && message.whiteboard) {
      return {
        id: message.id,
        Icon: StickyNote,
        kind: 'whiteboard',
        label: t('trace.kind.whiteboard'),
        title: `${message.whiteboard.category} · ${message.whiteboard.text}`,
        meta: t('trace.openWhiteboard'),
        color: '#f0b429',
        time,
        onClick: () => setInspectorTab('whiteboard'),
      }
    }
    if (message.kind === 'deliverable') {
      return {
        id: message.id,
        Icon: FileText,
        kind: 'deliverable',
        label: t('trace.kind.deliverable'),
        title: t('trace.deliverableReady'),
        meta: t('trace.openDeliverable'),
        color: '#0a84ff',
        time,
        onClick: () => setInspectorTab('deliverable'),
      }
    }
    if (message.kind === 'conductor' && message.text) {
      const isError = message.tone === 'error'
      return {
        id: message.id,
        Icon: isError ? AlertTriangle : Sparkles,
        kind: 'conductor',
        label: t('trace.kind.conductor'),
        title: preview(message.text),
        color: isError ? '#d64545' : '#0a84ff',
        time,
      }
    }
    if (message.kind === 'message' && message.text) {
      const author = message.author ?? 'you'
      const you = author === 'you'
      const agent = you ? null : getAgent(author)
      return {
        id: message.id,
        Icon: you ? User : MessagesSquare,
        kind: 'message',
        label: you ? t('trace.kind.user') : t('trace.kind.message'),
        title: preview(message.text),
        meta: agent ? agent.name : undefined,
        color: agent?.color,
        time,
      }
    }
    return {
      id: message.id,
      Icon: Activity,
      kind: 'activity',
      label: '',
      title: '',
    }
  })

  return (
    <div className="trace-tab">
      <div className={`trace-summary is-${status}`}>
        <div className="trace-summary-top">
          <span className={`trace-status is-${status}`}>
            {status === 'running' ? (
              <Loader2 size={10} className="spin" />
            ) : status === 'done' ? (
              <ShieldCheck size={10} />
            ) : (
              <span className="trace-status-dot" />
            )}
            {statusLabel}
          </span>
          <span className="trace-elapsed">
            <Timer size={11} />
            {formatDuration(runElapsed)}
          </span>
        </div>
        <div className="trace-stats">
          <div className="trace-stat">
            <span className="trace-stat-label">{t('trace.rounds')}</span>
            <span className="trace-stat-value">
              {Math.max(phaseIndex + 1, 0)}
              <span className="trace-stat-unit"> / {agendaRounds}</span>
            </span>
          </div>
          <div className="trace-stat">
            <span className="trace-stat-label">{t('trace.toolCalls')}</span>
            <span className="trace-stat-value">{toolCalls}</span>
          </div>
          <div className="trace-stat">
            <span className="trace-stat-label">{t('trace.handoffs')}</span>
            <span className="trace-stat-value">{handoffs}</span>
          </div>
          <div className="trace-stat">
            <span className="trace-stat-label">{t('trace.tokens')}</span>
            <span className="trace-stat-value">
              {budgetUsed.toLocaleString()}
              <span className="trace-stat-unit">
                {' '}
                / {(task.budgetTokens / 1000).toFixed(0)}k
              </span>
            </span>
          </div>
          <div className="trace-stat">
            <span className="trace-stat-label">{t('trace.cost')}</span>
            <span className="trace-stat-value">{cost}</span>
          </div>
          <div className="trace-stat">
            <span className="trace-stat-label">{t('trace.messages')}</span>
            <span className="trace-stat-value">
              {messages.filter((message) => message.kind === 'message').length}
            </span>
          </div>
        </div>
        <div className="trace-budget">
          <span className="trace-budget-fill" style={{ width: `${progress}%` }} />
        </div>
      </div>

      {items.length === 0 ? (
        <div className="empty-state trace-empty">
          <div className="empty-icon">
            <Activity size={18} />
          </div>
          <div className="empty-title">{t('trace.title')}</div>
          <div className="trace-empty-hint">{t('trace.emptyHint')}</div>
        </div>
      ) : (
        <>
          <div className="trace-section-head">
            <span>{t('trace.timeline')}</span>
            <span className={`trace-live-chip ${playing ? 'is-live' : ''}`}>
              <span className="trace-live-dot" />
              {playing ? t('trace.live') : `${items.length} 步`}
            </span>
          </div>
          <div className="trace-timeline">
            {items.map((item) => {
              if (item.kind === 'phase') {
                return (
                  <div key={item.id} className="trace-phase">
                    <span className="trace-phase-dot" />
                    <span className="trace-phase-title">{item.title}</span>
                    {item.time ? (
                      <span className="trace-time">{item.time}</span>
                    ) : null}
                  </div>
                )
              }
              const content = (
                <>
                  <span className="trace-icon">
                    <item.Icon size={11} />
                  </span>
                  <span className="trace-copy">
                    <span className="trace-line">
                      <span className="trace-label">{item.label}</span>
                      <span className="trace-title">{item.title}</span>
                    </span>
                    {item.detail ? (
                      <span className="trace-detail">{item.detail}</span>
                    ) : null}
                    {item.meta ? (
                      <span className="trace-meta">{item.meta}</span>
                    ) : null}
                  </span>
                  {item.onClick ? (
                    <ChevronRight size={11} className="trace-chevron" />
                  ) : item.time ? (
                    <span className="trace-time">{item.time}</span>
                  ) : null}
                </>
              )
              const style = {
                '--trace-color': item.color ?? 'var(--accent)',
              } as CSSProperties
              return item.onClick ? (
                <button
                  key={item.id}
                  type="button"
                  className={`trace-item is-${item.kind} is-action`}
                  style={style}
                  onClick={item.onClick}
                  title={item.meta}
                >
                  {content}
                </button>
              ) : (
                <div
                  key={item.id}
                  className={`trace-item is-${item.kind}`}
                  style={style}
                >
                  {content}
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
