import {
  Clock3,
  Coins,
  ListTree,
  MessageSquareDashed,
  PanelRight,
  RotateCcw,
  Square,
  Wrench,
} from 'lucide-react'
import { t } from '../i18n/zh'
import { useAppStore } from '../stores/useAppStore'
import { useAutoScroll } from '../features/meeting/hooks/useAutoScroll'
import { useMeetingProjection } from '../features/meeting/hooks/useMeetingProjection'
import { deriveMeetingStatus } from '../features/meeting/utils/meetingStatus'
import { ConnectedExpertPresenceBar } from '../features/meeting/components/ExpertPresenceBar'
import { MeetingHeader } from '../features/meeting/components/MeetingHeader'
import { MeetingProgress } from '../features/meeting/components/MeetingProgress'
import { MeetingTimeline } from '../features/meeting/components/MeetingTimeline'
import { NewMessageIndicator } from '../features/meeting/components/NewMessageIndicator'
import { TypingBlock } from './TypingBlock'
import { Composer } from './Composer'
import { TaskCard } from './TaskCard'

function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function RoomView() {
  const inspectorOpen = useAppStore((state) => state.inspectorOpen)
  const typing = useAppStore((state) => state.typing)
  const messages = useAppStore((state) => state.messages)
  const runElapsed = useAppStore((state) => state.runElapsed)
  const budgetUsed = useAppStore((state) => state.budgetUsed)
  const phaseIndex = useAppStore((state) => state.phaseIndex)
  const agendaRounds = useAppStore((state) => state.agenda.rounds.length)
  const task = useAppStore((state) => state.taskSpec)
  const activeRoomId = useAppStore((state) => state.activeRoomId)
  const runId = useAppStore((state) => state.runId)
  const rooms = useAppStore((state) => state.rooms)
  const roomTitle =
    rooms.find((room) => room.id === activeRoomId)?.title ?? task.title
  const runStatus = useAppStore((state) => state.runStatus)
  const startLive = useAppStore((state) => state.startLive)
  const stopLive = useAppStore((state) => state.stopLive)
  const toggleInspector = useAppStore((state) => state.toggleInspector)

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

  const statusLabel = liveRunning
    ? t('room.status.discussing')
    : liveDone
      ? t('room.status.done')
      : runStatus === 'stopped'
        ? '已停止'
        : runStatus === 'error'
          ? '运行出错'
          : t('room.status.idle')

  const elapsedLabel = formatDuration(runElapsed)
  const phaseLabel =
    phaseIndex < 0
      ? t('room.meta.pending')
      : `第 ${Math.min(phaseIndex + 1, agendaRounds)} / ${agendaRounds} 轮`
  const toolCalls = messages.filter(
    (message) =>
      message.kind === 'activity' && message.activity?.kind !== 'handoff',
  ).length
  const tokenLabel = `${(task.budgetTokens / 1000).toFixed(0)}k tokens`
  const primaryLabel = liveDone
    ? '重新运行'
    : liveRunning
      ? '停止'
      : '再次运行'

  const headerMeta = (
    <div className="run-meta">
      <span className="run-task">{task.title}</span>
      <span className="run-stat">
        <Clock3 size={10} />
        <span className="run-stat-value">{elapsedLabel}</span>
      </span>
      <span className="run-stat">
        <ListTree size={10} />
        <span className="run-stat-value">{phaseLabel}</span>
      </span>
      <span className="run-stat run-stat-tokens">
        <Coins size={10} />
        <span className="run-stat-value">{budgetUsed.toLocaleString()}</span>
        <span className="run-stat-unit">/ {tokenLabel}</span>
      </span>
      <span className="run-stat run-stat-tools">
        <Wrench size={10} />
        <span className="run-stat-value">{toolCalls}</span>
        <span className="run-stat-unit">{t('room.meta.tools')}</span>
      </span>
    </div>
  )

  const headerControls = (
    <>
      <MeetingProgress current={phaseIndex < 0 ? 0 : phaseIndex} total={agendaRounds} />
      {displayStatus !== 'idle' ? (
        <button
          type="button"
          className={`ctrl primary ${liveRunning ? 'is-stop' : ''}`}
          onClick={() => (liveRunning ? stopLive() : void startLive())}
          title={primaryLabel}
          aria-label={primaryLabel}
        >
          {liveRunning ? <Square size={13} /> : <RotateCcw size={16} />}
        </button>
      ) : null}
      <button
        type="button"
        className={`ctrl ${inspectorOpen ? 'is-on' : ''}`}
        onClick={toggleInspector}
        title={t('room.inspector')}
        aria-label={t('room.inspector')}
      >
        <PanelRight size={15} />
      </button>
    </>
  )

  return (
    <section className="room-view">
      <MeetingHeader
        title={roomTitle}
        statusLabel={statusLabel}
        statusTone={statusTone}
        meta={headerMeta}
        controls={headerControls}
      />
      <ConnectedExpertPresenceBar />
      <div className="room-scroll" ref={containerRef}>
        <div className="message-stream">
          <NewMessageIndicator visible={hasNewMessages} onClick={scrollToBottom} />
          <TaskCard />
          {messages.length === 0 ? (
            <div className="room-empty">
              <div className="empty-icon">
                <MessageSquareDashed size={20} />
              </div>
              <div className="empty-title">圆桌已就绪</div>
              <div className="empty-desc">
                在下方输入你的第一句话，圆桌会结合任务目标开始讨论。
              </div>
              <div className="room-empty-actions">
                <button
                  type="button"
                  className="btn"
                  onClick={() => useAppStore.getState().openSettings()}
                >
                  配置模型
                </button>
              </div>
            </div>
          ) : null}
          <MeetingTimeline events={events} />
          <TypingBlock ids={typing} />
        </div>
      </div>
      <Composer />
    </section>
  )
}
