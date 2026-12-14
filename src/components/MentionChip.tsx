import { Users } from 'lucide-react'
import type { CSSProperties } from 'react'
import { getAgent, self } from '../data/cast'
import type { MentionTarget } from '../types'

export function MentionChip({ target }: { target: MentionTarget }) {
  if (target === 'all') {
    return (
      <span className="mention is-all" title="全体成员">
        <Users size={9} className="mention-glyph" />
        @全体成员
      </span>
    )
  }

  const profile = target === 'you' ? self : getAgent(target)
  const title =
    target === 'you' ? '你' : `${profile.name} · ${getAgent(target).role}`

  return (
    <span
      className={`mention ${target === 'you' ? 'is-you' : ''}`}
      style={{ '--mention-color': profile.color } as CSSProperties}
      title={title}
    >
      <span className="mention-dot" aria-hidden="true" />
      @{profile.name}
    </span>
  )
}
