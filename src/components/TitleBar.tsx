import {
  Minus,
  Monitor,
  Moon,
  Search,
  Settings2,
  Square,
  Sun,
  X,
} from 'lucide-react'
import { getAgent } from '../data/cast'
import { t } from '../i18n/zh'
import { isTauriRuntime } from '../services/platform'
import { useAppStore } from '../stores/useAppStore'
import type { ThemeMode } from '../types'
import { BrandMark } from './BrandMark'

type WindowAction = 'close' | 'minimize' | 'maximize'

async function runWindowAction(action: WindowAction): Promise<void> {
  if (!isTauriRuntime()) return
  const { getCurrentWindow } = await import('@tauri-apps/api/window')
  const current = getCurrentWindow()
  if (action === 'close') await current.close()
  else if (action === 'minimize') await current.minimize()
  else await current.toggleMaximize()
}

export function TitleBar() {
  const view = useAppStore((state) => state.view)
  const rooms = useAppStore((state) => state.rooms)
  const theme = useAppStore((state) => state.theme)
  const setTheme = useAppStore((state) => state.setTheme)
  const openSettings = useAppStore((state) => state.openSettings)
  const openPalette = useAppStore((state) => state.openPalette)
  const desktop = isTauriRuntime()

  const themeLabel =
    theme === 'system'
      ? t('titlebar.themeSystem')
      : theme === 'light'
        ? t('titlebar.themeLight')
        : t('titlebar.themeDark')

  const ThemeIcon =
    theme === 'system' ? Monitor : theme === 'light' ? Sun : Moon

  const nextTheme: ThemeMode =
    theme === 'system' ? 'light' : theme === 'light' ? 'dark' : 'system'

  const crumb =
    view.kind === 'room'
      ? `圆桌 / ${rooms.find((room) => room.id === view.id)?.title ?? '圆桌'}`
      : `私聊 / ${getAgent(view.agentId).name}`

  return (
    <header className="titlebar" data-tauri-drag-region>
      <div className="brand" data-tauri-drag-region>
        <BrandMark size={24} />
        <span className="brand-name">{t('app.name')}</span>
      </div>
      <div className="titlebar-crumb" data-tauri-drag-region>
        {crumb}
      </div>
      <div className="titlebar-actions">
        <button
          type="button"
          className="palette-trigger"
          onClick={openPalette}
          title={t('titlebar.palette')}
          aria-label={t('titlebar.palette')}
        >
          <Search size={12} />
          <span>{t('titlebar.palette')}</span>
          <kbd>{t('titlebar.paletteKey')}</kbd>
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={() => setTheme(nextTheme)}
          title={themeLabel}
          aria-label={themeLabel}
        >
          <ThemeIcon size={16} />
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={() => openSettings()}
          title={t('titlebar.settings')}
          aria-label={t('titlebar.settings')}
        >
          <Settings2 size={16} />
        </button>
      </div>
      {desktop ? (
        <div className="window-controls">
          <button
            type="button"
            className="wc"
            onClick={() => void runWindowAction('minimize')}
            title={t('titlebar.minimize')}
            aria-label={t('titlebar.minimize')}
          >
            <Minus size={16} />
          </button>
          <button
            type="button"
            className="wc"
            onClick={() => void runWindowAction('maximize')}
            title={t('titlebar.maximize')}
            aria-label={t('titlebar.maximize')}
          >
            <Square size={13} />
          </button>
          <button
            type="button"
            className="wc wc-close"
            onClick={() => void runWindowAction('close')}
            title={t('titlebar.close')}
            aria-label={t('titlebar.close')}
          >
            <X size={16} />
          </button>
        </div>
      ) : null}
    </header>
  )
}
