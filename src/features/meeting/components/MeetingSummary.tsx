interface MeetingSummaryProps {
  goal: string
  phaseLabel: string
  positionCount: number
  openIssues: string[]
  conclusion?: string
}

/** Inspector-side summary: goal, current phase, positions, open issues and conclusion. */
export function MeetingSummary({
  goal,
  phaseLabel,
  positionCount,
  openIssues,
  conclusion,
}: MeetingSummaryProps) {
  return (
    <section className="meeting-summary">
      <div className="meeting-summary-row">
        <span className="meeting-summary-label">目标</span>
        <span>{goal}</span>
      </div>
      <div className="meeting-summary-row">
        <span className="meeting-summary-label">阶段</span>
        <span>{phaseLabel}</span>
      </div>
      <div className="meeting-summary-row">
        <span className="meeting-summary-label">观点</span>
        <span>{positionCount}</span>
      </div>
      {openIssues.length > 0 ? (
        <div className="meeting-summary-block">
          <div className="meeting-summary-label">待解决问题</div>
          <ul>
            {openIssues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {conclusion ? (
        <div className="meeting-summary-block">
          <div className="meeting-summary-label">阶段性结论</div>
          <div>{conclusion}</div>
        </div>
      ) : null}
    </section>
  )
}
