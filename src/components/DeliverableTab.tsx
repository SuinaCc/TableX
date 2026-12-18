import { FileText } from 'lucide-react'
import { t } from '../i18n/zh'
import { useAppStore } from '../stores/useAppStore'
import { DeliverableCard } from './DeliverableCard'

export function DeliverableTab() {
  const messages = useAppStore((state) => state.messages)
  const runDeliverable = useAppStore((state) => state.runDeliverable)
  const ready =
    Boolean(runDeliverable) ||
    messages.some((message) => message.kind === 'deliverable')

  if (!ready) {
    return (
      <div className="empty-state">
        <div className="empty-icon">
          <FileText size={18} />
        </div>
        <div className="empty-title">{t('inspector.deliverable')}</div>
        <div className="trace-empty-hint">{t('deliverable.emptyHint')}</div>
      </div>
    )
  }

  return <DeliverableCard variant="full" />
}
