import iconUrl from '../assets/brand-icon.png'

/** App icon used in the titlebar and About panel. */
export function BrandMark({
  size = 24,
  className = '',
}: {
  size?: number
  className?: string
}) {
  return (
    <img
      className={`brand-mark ${className}`.trim()}
      src={iconUrl}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      draggable={false}
    />
  )
}
