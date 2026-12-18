import {
  Activity,
  FileText,
  History,
  LayoutDashboard,
  ListChecks,
  StickyNote,
  X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect } from 'react'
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

  // On narrow layouts the inspector is an overlay drawer, so Escape should
  // dismiss it — unless a modal sheet stacked above it owns the key.
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (window.innerWidth > 1180) return
      if (document.querySelector('.sheet-backdrop')) return
      setInspectorOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setInspectorOpen])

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
            aria-label={t('inspector.close')}
            title={t('inspector.close')}
          >
            <X size={15} />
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
              aria-label={label}
              title={label}
              className={`inspector-tab ${
                inspectorTab === id ? 'is-active' : ''
              }`}
              onClick={() => setInspectorTab(id)}
            >
              <Icon size={15} />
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
