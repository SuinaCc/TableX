import type { ReactNode } from 'react'

export type IconTileTone =
  | 'accent'
  | 'blue'
  | 'gold'
  | 'claude'
  | 'gpt'
  | 'gemini'
  | 'neutral'
  | 'danger'

export type IconTileSize = 'sm' | 'md' | 'lg'

/**
 * Shared module tile: a soft tinted squircle behind an icon. Color only ever
 * appears in small areas like this (see DESIGN-BOOK.md §4.6).
 */
export function IconTile({
  tone = 'accent',
  size = 'md',
  children,
  className = '',
}: {
  tone?: IconTileTone
  size?: IconTileSize
  children: ReactNode
  className?: string
}) {
  return (
    <span
      className={`icon-tile is-${tone} is-${size} ${className}`.trim()}
      aria-hidden="true"
    >
      {children}
    </span>
  )
}
