import { useEffect } from 'react'
import { useAppStore } from '../stores/useAppStore'
import { ACCENTS } from '../utils/accents'

export function useTheme(): void {
  const theme = useAppStore((state) => state.theme)
  const reduceTransparency = useAppStore(
    (state) => state.reduceTransparency,
  )
  const reduceMotion = useAppStore((state) => state.reduceMotion)
  const accent = useAppStore((state) => state.accent)

  useEffect(() => {
    const root = document.documentElement
    const media = window.matchMedia('(prefers-color-scheme: dark)')

    const apply = (): void => {
      const resolved =
        theme === 'system' ? (media.matches ? 'dark' : 'light') : theme
      root.dataset.theme = resolved
      root.dataset.transparency = reduceTransparency ? 'reduced' : 'standard'
      root.dataset.motion = reduceMotion ? 'reduced' : 'standard'

      const preset = ACCENTS[accent] ?? ACCENTS.blue
      const tone = resolved === 'dark' ? preset.dark : preset.light
      root.style.setProperty('--accent', tone.accent)
      root.style.setProperty('--accent-strong', tone.strong)
      root.style.setProperty('--accent-soft', tone.soft)
      root.style.setProperty(
        '--bubble-you',
        `linear-gradient(135deg, ${tone.bubble[0]}, ${tone.bubble[1]})`,
      )

      const meta = document.querySelector('meta[name="theme-color"]')
      if (meta) {
        meta.setAttribute('content', resolved === 'dark' ? '#1c1d1b' : '#f7f7f5')
      }
    }

    apply()

    if (theme === 'system') {
      media.addEventListener('change', apply)
      return () => media.removeEventListener('change', apply)
    }
    return undefined
  }, [theme, reduceTransparency, reduceMotion, accent])
}
