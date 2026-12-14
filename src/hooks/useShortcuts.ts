import { useEffect } from 'react'
import { useAppStore } from '../stores/useAppStore'

function isInteractiveTarget(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null
  if (!element) return false
  if (element.isContentEditable) return true
  const tag = element.tagName
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    tag === 'BUTTON' ||
    tag === 'A'
  )
}

export function useShortcuts(): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      const state = useAppStore.getState()
      const modifier = event.metaKey || event.ctrlKey

      if (modifier && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        if (state.settingsOpen) return
        state.togglePalette()
        return
      }

      if (state.paletteOpen || state.settingsOpen) return

      if (
        event.code === 'Space' &&
        !event.repeat &&
        !isInteractiveTarget(event.target) &&
        state.view.kind === 'room'
      ) {
        event.preventDefault()
        state.togglePlayback()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
