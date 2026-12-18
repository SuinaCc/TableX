import type { ReactNode } from 'react'

interface MeetingHeaderProps {
  title: string
  /** Human status sentence derived from real state, e.g. "进行中 · 第 2 轮 独立初稿". */
  statusLabel: string
  statusTone: string
  meta?: ReactNode
  actions?: ReactNode
  /** Stage content: agenda rail, member seats and the task strip. */
  children?: ReactNode
}

/** Meeting stage header: status sentence, title, primary actions and stage blocks. */
export function MeetingHeader({
  title,
  statusLabel,
  statusTone,
  meta,
  actions,
  children,
}: MeetingHeaderProps) {
  return (
    <header className="stage-head">
      <div className="stage-kicker-row">
        <span className={`stage-kicker is-${statusTone}`}>
          <span className="stage-status-dot" aria-hidden="true" />
          <span className="stage-status-label">{statusLabel}</span>
          {meta ? <span className="stage-meta">{meta}</span> : null}
        </span>
        {actions ? <div className="stage-actions">{actions}</div> : null}
      </div>
      <h1 className="stage-title">{title}</h1>
      {children}
    </header>
  )
}
