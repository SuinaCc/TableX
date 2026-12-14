import {
  Clock3,
  Coins,
  ListTree,
  MessageSquareDashed,
  PanelRight,
  Play,
  RotateCcw,
  Square,
  Wrench,
} from 'lucide-react'
import { useEffect, useRef } from 'react'
import { phases } from '../data/phases'
import { t } from '../i18n/zh'
import { useAppStore } from '../stores/useAppStore'
import { AgentRail } from './AgentRail'
import { Composer } from './Composer'
import { MessageList } from './MessageList'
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
  const task = useAppStore((state) => state.taskSpec)
  const activeRoomId = useAppStore((state) => state.activeRoomId)
  const rooms = useAppStore((state) => state.rooms)
  const roomTitle =
    rooms.find((room) => room.id === activeRoomId)?.title ?? task.title
  const runStatus = useAppStore((state) => state.runStatus)
  const startLive = useAppStore((state) => state.startLive)
  const stopLive = useAppStore((state) => state.stopLive)
  const toggleInspector = useAppStore((state) => state.toggleInspector)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = scrollRef.current
    if (!element) return
    element.scrollTop = element.scrollHeight
  }, [messages.length, typing.length])

  const liveRunning = runStatus === 'running'
  const liveDone = runStatus === 'done'
  const liveStopped = runStatus === 'stopped'
  const liveError = runStatus === 'error'

  const status = liveRunning
    ? 'discussing'
    : liveDone
      ? 'done'
      : liveStopped || liveError
        ? 'paused'
        : 'idle'

  const statusLabel = liveRunning
    ? t('room.status.discussing')
    : liveDone
      ? t('room.status.done')
      : liveStopped
        ? '已停止'
        : liveError
          ? '运行出错'
          : t('room.status.idle')

  const elapsedLabel = formatDuration(runElapsed)
  const phaseLabel =
    phaseIndex < 0
      ? t('room.meta.pending')
      : `第 ${Math.min(phaseIndex + 1, phases.length)} / ${phases.length} 轮`
  const toolCalls = messages.filter(
    (message) =>
      message.kind === 'activity' && message.activity?.kind !== 'handoff',
  ).length
  const tokenLabel = `${(task.budgetTokens / 1000).toFixed(0)}k tokens`
  const primaryLabel = liveDone
    ? '重新运行'
    : liveRunning
      ? '停止'
      : liveStopped || liveError
        ? '再次运行'
        : '开始圆桌'

  return (
    <section className="room-view">
      <header className="room-header">
        <div className="room-head-top">
          <div className="room-title-block">
            <div className="room-title-row">
              <h1>{roomTitle}</h1>
              <span className={`status-pill is-${status}`}>
                <span className="status-dot" />
                {statusLabel}
              </span>
            </div>
            <div className="room-subtitle run-meta">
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
                <span className="run-stat-value">
                  {budgetUsed.toLocaleString()}
                </span>
                <span className="run-stat-unit">/ {tokenLabel}</span>
              </span>
              <span className="run-stat run-stat-tools">
                <Wrench size={10} />
                <span className="run-stat-value">{toolCalls}</span>
                <span className="run-stat-unit">{t('room.meta.tools')}</span>
              </span>
            </div>
          </div>
          <div className="room-controls">
            <button
              type="button"
              className={`ctrl primary ${liveRunning ? 'is-stop' : ''}`}
              onClick={() => (liveRunning ? stopLive() : void startLive())}
              title={primaryLabel}
              aria-label={primaryLabel}
            >
              {liveRunning ? (
                <Square size={13} />
              ) : liveDone || liveStopped || liveError ? (
                <RotateCcw size={16} />
              ) : (
                <Play size={15} />
              )}
            </button>
            <button
              type="button"
              className={`ctrl ${inspectorOpen ? 'is-on' : ''}`}
              onClick={toggleInspector}
              title={t('room.inspector')}
              aria-label={t('room.inspector')}
            >
              <PanelRight size={15} />
            </button>
          </div>
        </div>
        <AgentRail />
      </header>
      <div className="room-scroll" ref={scrollRef}>
        <div className="message-stream">
          <TaskCard />
          {messages.length === 0 ? (
            <div className="room-empty">
              <div className="empty-icon">
                <MessageSquareDashed size={20} />
              </div>
              <div className="empty-title">圆桌已就绪</div>
              <div className="room-empty-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => void startLive()}
                >
                  <Play size={13} />
                  开始圆桌
                </button>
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
          <MessageList />
        </div>
      </div>
      <Composer />
    </section>
  )
}
