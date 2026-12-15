import {
  ArrowUpRight,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  FileText,
  Printer,
} from 'lucide-react'
import { t } from '../i18n/zh'
import { useAppStore } from '../stores/useAppStore'
import {
  copyText,
  deliverableToMarkdown,
  downloadHtml,
  downloadMarkdown,
  printDeliverable,
} from '../utils/files'
import { Markdown } from './Markdown'

export function DeliverableCard({
  variant = 'inline',
}: {
  variant?: 'inline' | 'full'
}) {
  const setInspectorOpen = useAppStore((state) => state.setInspectorOpen)
  const setInspectorTab = useAppStore((state) => state.setInspectorTab)
  const showToast = useAppStore((state) => state.showToast)
  const deliverable = useAppStore((state) => state.runDeliverable)

  if (!deliverable) return null

  const handleExport = (): void => {
    downloadMarkdown(deliverable)
    showToast(t('deliverable.exported'))
  }

  const handleExportHtml = (): void => {
    downloadHtml(deliverable)
    showToast(t('deliverable.htmlExported'))
  }

  const handlePrint = (): void => {
    printDeliverable(deliverable)
    showToast(t('deliverable.printing'))
  }

  const handleCopy = async (): Promise<void> => {
    const ok = await copyText(deliverableToMarkdown(deliverable))
    showToast(ok ? t('deliverable.copied') : t('toast.copyFailed'))
  }

  return (
    <div className={`deliverable-card ${variant === 'full' ? 'is-full' : ''}`}>
      <div className="deliverable-glow" aria-hidden="true" />
      <div className="deliverable-head">
        <div className="deliverable-icon">
          <FileText size={20} />
        </div>
        <div className="deliverable-title-block">
          <div className="deliverable-kicker">交付物</div>
          <h3>{deliverable.title}</h3>
        </div>
        <span className="deliverable-badge">
          <CheckCircle2 size={12} />
          {t('deliverable.ready')}
        </span>
      </div>
      <p className="deliverable-summary">{deliverable.summary}</p>
      <div className="deliverable-sections">
        {deliverable.sections.map((section, index) => (
          <div className="deliverable-section" key={`${section.heading}-${index}`}>
            <div className="deliverable-section-head">
              <span className="deliverable-section-index">
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className="deliverable-section-title">{section.heading}</span>
            </div>
            <div className="deliverable-body">
              <Markdown>{section.body}</Markdown>
            </div>
          </div>
        ))}
      </div>
      <div className="deliverable-actions">
        {variant === 'inline' ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setInspectorOpen(true)
              setInspectorTab('deliverable')
            }}
          >
            {t('deliverable.view')}
            <ArrowUpRight size={14} />
          </button>
        ) : null}
        <button type="button" className="btn" onClick={handleExport}>
          <Download size={14} />
          {t('deliverable.export')}
        </button>
        <button type="button" className="btn" onClick={handleExportHtml}>
          <Code2 size={14} />
          {t('deliverable.exportHtml')}
        </button>
        <button type="button" className="btn" onClick={handlePrint}>
          <Printer size={14} />
          {t('deliverable.print')}
        </button>
        <button type="button" className="btn btn-ghost" onClick={handleCopy}>
          <Copy size={14} />
          {t('deliverable.copy')}
        </button>
      </div>
    </div>
  )
}
