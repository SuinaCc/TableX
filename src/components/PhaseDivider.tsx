export function PhaseDivider({
  round,
  title,
}: {
  round: string
  title: string
}) {
  return (
    <div className="phase-divider">
      <span className="line" />
      <span className="label">
        <span className="round">{round}</span>
        <span className="title">{title}</span>
      </span>
      <span className="line" />
    </div>
  )
}
