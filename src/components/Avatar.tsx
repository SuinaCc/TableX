import { getAuthor } from '../data/cast'
import type { AuthorId } from '../types'

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg'

type AvatarProps = {
  author: AuthorId
  size?: AvatarSize
  active?: boolean
  className?: string
}

export function Avatar({
  author,
  size = 'md',
  active = false,
  className = '',
}: AvatarProps) {
  const profile = getAuthor(author)
  return (
    <span
      className={`avatar avatar-${size} ${active ? 'is-active' : ''} ${className}`}
      style={{ backgroundImage: profile.gradient }}
      title={profile.name}
      aria-hidden="true"
    >
      <span className="avatar-glyph">{profile.avatar}</span>
      {active ? <span className="avatar-pulse" /> : null}
    </span>
  )
}
