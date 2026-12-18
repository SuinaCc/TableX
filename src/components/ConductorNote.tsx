import { AlertTriangle, Sparkles } from 'lucide-react'

export function ConductorNote({
  text,
  tone,
}: {
  text: string
  tone?: 'error'
}) {
  const isError = tone === 'error'
  return (
    <div className={`conductor-note${isError ? ' is-error' : ''}`}>
      {isError ? <AlertTriangle size={12} /> : <Sparkles size={12} />}
      <span>{text}</span>
    </div>
  )
}
