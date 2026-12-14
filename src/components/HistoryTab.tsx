import {
  CheckCircle2,
  Clock3,
  FileText,
  History,
  Loader2,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import { useEffect } from 'react'
import { t } from '../i18n/zh'
import { useAppStore } from '../stores/useAppStore'
import type { RunStatus } from '../types'

const statusLabel: Record<RunStatus, string> = {
  idle: t('history.status.idle'),
  running: t('history.status.running'),
  done: t('history.status.done'),
  stopped: t('history.status.stopped'),
  error: t('history.status.error'),
}

function timeLabel(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

export function HistoryTab() {
  const history = useAppStore((state) => state.history)
  const historyBusy = useAppStore((state) => state.historyBusy)
  const currentRunId = useAppStore((state) => state.runId)
  const activeRoomId = useAppStore((state) => state.activeRoomId)
  const refreshHistory = useAppStore((state) => state.refreshHistory)
  const openHistoryRun = useAppStore((state) => state.openHistoryRun)
  const deleteHistoryRun = useAppStore((state) => state.deleteHistoryRun)

  useEffect(() => {
    void refreshHistory()
  }, [refreshHistory, activeRoomId])

  return (
    <div className="history-tab">
      <div className="trace-section-head">
        <span>{t('inspector.history')}</span>
        <button
          type="button"
          className="history-refresh"
          onClick={() => void refreshHistory()}
          disabled={historyBusy}
          title={t('history.refresh')}
          aria-label={t('history.refresh')}
        >
          {historyBusy ? (
            <Loader2 size={12} className="spin" />
          ) : (
            <RefreshCw size={12} />
          )}
        </button>
      </div>

      {history.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            <History size={18} />
          </div>
          <div className="empty-title">{t('history.empty')}</div>
          <div className="trace-empty-hint">{t('history.emptyHint')}</div>
        </div>
      ) : (
        <div className="history-list">
          {history.map((run) => {
            const current = run.runId === currentRunId
            return (
              <div
                key={run.runId}
                className={`history-item ${current ? 'is-current' : ''}`}
              >
                <button
                  type="button"
                  className="history-main"
                  onClick={() => void openHistoryRun(run.runId)}
                >
                  <span className={`history-status is-${run.status}`}>
                    {run.status === 'done' ? (
                      <CheckCircle2 size={11} />
                    ) : (
                      <Clock3 size={11} />
                    )}
                    {statusLabel[run.status]}
                  </span>
                  <span className="history-title">
                    {run.deliverableTitle ?? t('history.untitled')}
                  </span>
                  <span className="history-meta">
                    <span>{timeLabel(run.updatedAt)}</span>
                    <span>{run.messageCount} 条发言</span>
                    <span>{run.usedTokens.toLocaleString()} tokens</span>
                    {run.costCny > 0 ? (
                      <span>¥{run.costCny.toFixed(2)}</span>
                    ) : null}
                    {run.deliverableTitle ? (
                      <span className="history-deliverable">
                        <FileText size={10} />
                        {t('deliverable.ready')}
                      </span>
                    ) : null}
                    {current ? (
                      <span className="history-current">
                        {t('history.current')}
                      </span>
                    ) : null}
                  </span>
                </button>
                <button
                  type="button"
                  className="history-delete"
                  onClick={() => void deleteHistoryRun(run.runId)}
                  title={t('history.delete')}
                  aria-label={t('history.delete')}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
