import {
  Clock3,
  Coins,
  Download,
  PanelRight,
  RotateCcw,
  Square,
  Wrench,
} from 'lucide-react'
import { t } from '../i18n/zh'
import { isConfigured } from '../services/providers'
import { useAppStore } from '../stores/useAppStore'
import { useProviderStore } from '../stores/useProviderStore'
import { downloadMarkdown } from '../utils/files'
import { useAutoScroll } from '../features/meeting/hooks/useAutoScroll'
import { useMeetingProjection } from '../features/meeting/hooks/useMeetingProjection'
import { deriveMeetingStatus } from '../features/meeting/utils/meetingStatus'
import { ConnectedAgendaRail } from '../features/meeting/components/AgendaRail'
import { ConnectedExpertPresenceBar } from '../features/meeting/components/ExpertPresenceBar'
import { MeetingHeader } from '../features/meeting/components/MeetingHeader'
import { MeetingTimeline } from '../features/meeting/components/MeetingTimeline'
import { NewMessageIndicator } from '../features/meeting/components/NewMessageIndicator'
import { TypingBlock } from './TypingBlock'
import { Composer } from './Composer'
import { TaskStrip } from './TaskStrip'

function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

/** Roundtable illustration for the empty state (inline SVG, theme-aware). */
function RoundTableArt() {
  return (
    <svg
      className="room-empty-art"
      viewBox="0 0 96 96"
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="48"
        cy="48"
        r="34"
        stroke="var(--border-strong)"
        strokeWidth="1.5"
        strokeDasharray="3 5"
      />
      <circle cx="48" cy="48" r="15" fill="var(--accent-soft)" />
      <circle cx="48" cy="48" r="5.5" fill="var(--accent)" />
      <circle cx="48" cy="14" r="7" fill="var(--member-claude)" />
      <circle cx="77" cy="64" r="7" fill="var(--member-gpt)" />
      <circle cx="19" cy="64" r="7" fill="var(--member-gemini)" />
      <path
        d="M41 48a7 7 0 0 1 14 0"
        stroke="var(--accent)"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity=".55"
      />
    </svg>
  )
}

function RoomHero({
  ready,
  onStart,
  onConfigure,
  onOpenTask,
}: {
  ready: boolean
  onStart: () => void
  onConfigure: () => void
  onOpenTask: () => void
}) {
  return (
    <div className="room-empty">
      <RoundTableArt />
      <div className="room-empty-title">
        {ready ? '圆桌已就绪' : '先连接一位成员'}
      </div>
      <div className="room-empty-desc">
        {ready
          ? '在下方说第一句话，成员会围绕任务目标开始讨论。'
          : '配置任意一个模型的 API Key，成员就可以入座开始讨论。'}
      </div>
      <div className="room-empty-actions">
        <button
          type="button"
          className="btn btn-primary"
          onClick={ready ? onStart : onConfigure}
        >
          {ready ? '开始会议' : '配置模型'}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onOpenTask}>
          查看任务与议程
        </button>
      </div>
    </div>
  )
}

export function RoomView() {
  const inspectorOpen = useAppStore((state) => state.inspectorOpen)
  const typing = useAppStore((state) => state.typing)
  const messages = useAppStore((state) => state.messages)
  const runElapsed = useAppStore((state) => state.runElapsed)
  const budgetUsed = useAppStore((state) => state.budgetUsed)
  const phaseIndex = useAppStore((state) => state.phaseIndex)
  const agenda = useAppStore((state) => state.agenda)
  const agendaRounds = agenda.rounds.length
  const task = useAppStore((state) => state.taskSpec)
  const activeRoomId = useAppStore((state) => state.activeRoomId)
  const runId = useAppStore((state) => state.runId)
  const rooms = useAppStore((state) => state.rooms)
  const roomTitle =
    rooms.find((room) => room.id === activeRoomId)?.title ?? task.title
  const runStatus = useAppStore((state) => state.runStatus)
  const runDeliverable = useAppStore((state) => state.runDeliverable)
  const roomMembers = useAppStore((state) => state.roomMembers)
  const startLive = useAppStore((state) => state.startLive)
  const stopLive = useAppStore((state) => state.stopLive)
  const toggleInspector = useAppStore((state) => state.toggleInspector)
  const openSettings = useAppStore((state) => state.openSettings)
  const openTaskSheet = useAppStore((state) => state.openTaskSheet)
  const configs = useProviderStore((state) => state.configs)

  // Real scoped timeline projection: messages + real runtime records only.
  const { events } = useMeetingProjection(activeRoomId ?? '', runId ?? undefined)

  const scopeKey = `${activeRoomId}:${runId ?? ''}`
  const { containerRef, hasNewMessages, scrollToBottom } = useAutoScroll({
    messageCount: messages.length,
    typingCount: typing.length,
    scopeKey,
  })

  const liveRunning = runStatus === 'running'
  const liveDone = runStatus === 'done'
  const hasConfiguredMember = roomMembers.some(
    (id) => configs[id] !== undefined && isConfigured(configs[id]),
  )

  // Display status is derived from the real RunStatus state machine only.
  const displayStatus = deriveMeetingStatus({ runStatus })
  const statusTone =
    displayStatus === 'discussing'
      ? 'discussing'
      : displayStatus === 'done'
        ? 'done'
        : displayStatus === 'waiting'
          ? 'waiting'
          : displayStatus === 'error'
            ? 'error'
            : displayStatus === 'stopped'
              ? 'paused'
              : 'idle'

  const currentRound =
    phaseIndex >= 0 && agenda.rounds[phaseIndex]
      ? agenda.rounds[phaseIndex].title
      : ''
  const statusLabel =
    runStatus === 'running'
      ? currentRound
        ? `进行中 · 第 ${Math.min(phaseIndex + 1, agendaRounds)} 轮 ${currentRound}`
        : '进行中 · 准备开场'
      : liveDone
        ? runDeliverable
          ? '会议完成 · 交付物已生成'
          : '会议完成'
        : runStatus === 'stopped'
          ? '已停止 · 可重新运行或继续追问'
          : runStatus === 'error'
            ? '运行出错 · 可重新运行或查看对话'
            : '已就绪，等你开场'

  const elapsedLabel = formatDuration(runElapsed)
  const toolCalls = messages.filter(
    (message) =>
      message.kind === 'activity' && message.activity?.kind !== 'handoff',
  ).length
  const tokenLabel = `${(task.budgetTokens / 1000).toFixed(0)}k tokens`

  const exportDeliverable = (): void => {
    const deliverable = useAppStore.getState().runDeliverable
    if (!deliverable) return
    downloadMarkdown(deliverable)
    useAppStore.getState().showToast(t('deliverable.exported'))
  }

  const meta = (
    <>
      <span className="stage-meta-item">
        <Clock3 size={12} />
        <span className="num">{elapsedLabel}</span>
      </span>
      <span className="stage-meta-item stage-meta-wide">
        <Coins size={12} />
        <span className="num">
          {budgetUsed.toLocaleString()} / {tokenLabel}
        </span>
      </span>
      <span className="stage-meta-item stage-meta-wide">
        <Wrench size={12} />
        <span className="num">{toolCalls}</span>
      </span>
    </>
  )

  const actions = (
    <>
      {liveRunning ? (
        <button
          type="button"
          className="btn btn-secondary stage-primary"
          onClick={stopLive}
          title="停止会议"
        >
          <Square size={12} fill="currentColor" />
          停止会议
        </button>
      ) : null}
      {liveDone && runDeliverable ? (
        <>
          <button
            type="button"
            className="btn btn-primary stage-primary"
            onClick={exportDeliverable}
          >
            <Download size={14} />
            导出交付物
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => void startLive()}
            title="重新运行"
          >
            <RotateCcw size={14} />
            重新运行
          </button>
        </>
      ) : null}
      {liveDone && !runDeliverable ? (
        <button
          type="button"
          className="btn btn-primary stage-primary"
          onClick={() => void startLive()}
        >
          <RotateCcw size={14} />
          重新运行
        </button>
      ) : null}
      {runStatus === 'stopped' || runStatus === 'error' ? (
        <button
          type="button"
          className="btn btn-primary stage-primary"
          onClick={() => void startLive()}
        >
          <RotateCcw size={14} />
          重新运行
        </button>
      ) : null}
      <button
        type="button"
        className={`icon-btn stage-inspector-toggle ${inspectorOpen ? 'is-on' : ''}`}
        onClick={toggleInspector}
        title={t('room.inspector')}
        aria-label={t('room.inspector')}
      >
        <PanelRight size={16} />
      </button>
    </>
  )

  return (
    <section className="room-view">
      <MeetingHeader
        title={roomTitle}
        statusLabel={statusLabel}
        statusTone={statusTone}
        meta={meta}
        actions={actions}
      >
        <ConnectedAgendaRail />
        <ConnectedExpertPresenceBar />
        {messages.length > 0 ? <TaskStrip /> : null}
      </MeetingHeader>
      <div className="room-scroll" ref={containerRef}>
        <div className="message-stream">
          <NewMessageIndicator visible={hasNewMessages} onClick={scrollToBottom} />
          {messages.length === 0 ? (
            <RoomHero
              ready={hasConfiguredMember}
              onStart={() => void startLive()}
              onConfigure={() => openSettings(undefined, 'models')}
              onOpenTask={openTaskSheet}
            />
          ) : null}
          <MeetingTimeline events={events} />
          <TypingBlock ids={typing} />
        </div>
      </div>
      <Composer />
    </section>
  )
}
