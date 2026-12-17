import {
  Activity,
  FileText,
  History,
  ListChecks,
  StickyNote,
  X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { motion } from 'motion/react'
import { LayoutDashboard } from 'lucide-react'
import { t } from '../i18n/zh'
import { useAppStore } from '../stores/useAppStore'
import type { InspectorTab } from '../types'
import { MeetingOverview } from '../features/meeting/components/MeetingOverview'
import { DeliverableTab } from './DeliverableTab'
import { HistoryTab } from './HistoryTab'
import { TaskTab } from './TaskTab'
import { TraceTab } from './TraceTab'
import { WhiteboardTab } from './WhiteboardTab'

const tabs: { id: InspectorTab; label: string; Icon: LucideIcon }[] = [
  { id: 'overview', label: t('inspector.overview'), Icon: LayoutDashboard },
  { id: 'task', label: t('inspector.task'), Icon: ListChecks },
  { id: 'trace', label: t('inspector.trace'), Icon: Activity },
  { id: 'whiteboard', label: t('inspector.whiteboard'), Icon: StickyNote },
  { id: 'deliverable', label: t('inspector.deliverable'), Icon: FileText },
  { id: 'history', label: t('inspector.history'), Icon: History },
]

export function Inspector() {
  const inspectorTab = useAppStore((state) => state.inspectorTab)
  const setInspectorTab = useAppStore((state) => state.setInspectorTab)
  const setInspectorOpen = useAppStore((state) => state.setInspectorOpen)
  const whiteboardUnread = useAppStore((state) => state.whiteboardUnread)
  const deliverableUnread = useAppStore((state) => state.deliverableUnread)
  const playing = useAppStore((state) => state.playing)

  const unread: Record<InspectorTab, boolean> = {
    overview: false,
    task: false,
    trace: playing && inspectorTab !== 'trace',
    whiteboard: whiteboardUnread,
    deliverable: deliverableUnread,
    history: false,
  }

  return (
    <motion.aside
      className="inspector"
      initial={{ x: 28, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 28, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 32 }}
    >
      <div className="inspector-head">
        <div className="inspector-title-row">
          <span className="inspector-title">{t('inspector.title')}</span>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setInspectorOpen(false)}
            aria-label={t('common.close')}
            title={t('common.close')}
          >
            <X size={14} />
          </button>
        </div>
        <div
          className="inspector-tabs"
          role="tablist"
          aria-label={t('inspector.title')}
        >
          {tabs.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={inspectorTab === id}
              className={`inspector-tab ${
                inspectorTab === id ? 'is-active' : ''
              }`}
              onClick={() => setInspectorTab(id)}
            >
              <Icon size={12} />
              {label}
              {unread[id] ? <span className="tab-dot" /> : null}
            </button>
          ))}
        </div>
      </div>
      <div className="inspector-body">
        {inspectorTab === 'overview' ? (
          <MeetingOverview />
        ) : inspectorTab === 'task' ? (
          <TaskTab />
        ) : inspectorTab === 'trace' ? (
          <TraceTab />
        ) : inspectorTab === 'whiteboard' ? (
          <WhiteboardTab />
        ) : inspectorTab === 'history' ? (
          <HistoryTab />
        ) : (
          <DeliverableTab />
        )}
      </div>
    </motion.aside>
  )
}
