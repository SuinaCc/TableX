import { Sparkles } from 'lucide-react'

export function ConductorNote({ text }: { text: string }) {
  return (
    <div className="conductor-note">
      <Sparkles size={12} />
      <span>{text}</span>
    </div>
  )
}
