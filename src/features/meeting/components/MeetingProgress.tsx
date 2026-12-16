interface MeetingProgressProps {
  current: number
  total: number
}

/** Compact agenda round progress shown in the meeting header area. */
export function MeetingProgress({ current, total }: MeetingProgressProps) {
  if (total <= 0) return null
  const safeCurrent = Math.min(Math.max(current, 0), total - 1)

  return (
    <div className="meeting-progress" aria-label={`议程第 ${safeCurrent + 1} / ${total} 轮`}>
      <span className="meeting-progress-current">{safeCurrent + 1}</span>
      <span className="meeting-progress-separator">/</span>
      <span className="meeting-progress-total">{total}</span>
    </div>
  )
}
