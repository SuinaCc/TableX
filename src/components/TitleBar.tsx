import { Minus, Search, Settings2, Square, X } from 'lucide-react'
import { t } from '../i18n/zh'
import { isTauriRuntime } from '../services/platform'
import { useAppStore } from '../stores/useAppStore'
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

/**
 * Global chrome only: brand, command trigger, settings and window controls.
 * Theme switching lives in Settings → Appearance; page actions live in the
 * meeting stage header. See DESIGN-BOOK.md §6.1.
 */
export function TitleBar() {
  const openSettings = useAppStore((state) => state.openSettings)
  const openPalette = useAppStore((state) => state.openPalette)
  const desktop = isTauriRuntime()

  return (
    <header className="titlebar" data-tauri-drag-region>
      <div className="brand" data-tauri-drag-region>
        <BrandMark size={24} />
        <span className="brand-name">{t('app.name')}</span>
      </div>
      <button
        type="button"
        className="tb-cmd"
        onClick={openPalette}
        title={t('titlebar.palette')}
        aria-label={t('titlebar.palette')}
      >
        <Search size={14} />
        <span className="tb-cmd-label">{t('titlebar.palette')}</span>
        <kbd>{t('titlebar.paletteKey')}</kbd>
      </button>
      <div className="titlebar-actions">
        <button
          type="button"
          className="icon-btn"
          onClick={() => openSettings()}
          title={t('titlebar.settings')}
          aria-label={t('titlebar.settings')}
        >
          <Settings2 size={16} />
        </button>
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
              <Square size={12} />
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
      </div>
    </header>
  )
}
