import type { ReactNode } from 'react'

interface MeetingHeaderProps {
  title: string
  statusLabel: string
  statusTone: string
  meta?: ReactNode
  controls?: ReactNode
}

/** Meeting header: title, derived status and existing control actions. */
export function MeetingHeader({ title, statusLabel, statusTone, meta, controls }: MeetingHeaderProps) {
  return (
    <header className="meeting-header">
      <div className="meeting-header-main">
        <div className="meeting-title-row">
          <h1>{title}</h1>
          <span className={`status-pill is-${statusTone}`}>
            <span className="status-dot" />
            {statusLabel}
          </span>
        </div>
        {meta ? <div className="meeting-header-meta">{meta}</div> : null}
      </div>
      {controls ? <div className="meeting-header-controls">{controls}</div> : null}
    </header>
  )
}
