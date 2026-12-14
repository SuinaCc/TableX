import { Download, Loader2, Monitor, Moon, RefreshCw, Sun, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { getAgent } from '../data/cast'
import { t } from '../i18n/zh'
import { isTauriRuntime } from '../services/platform'
import { openExternal } from '../services/updater'
import {
  bucketCostCny,
  totalCostCny,
  totalRequests,
} from '../services/usage'
import { useAppStore } from '../stores/useAppStore'
import { useUsageStore } from '../stores/useUsageStore'
import type { ThemeMode } from '../types'
import { ACCENT_IDS, ACCENTS } from '../utils/accents'
import { APP_VERSION } from '../version'
import { BrandMark } from './BrandMark'
import { ProviderSettings } from './ProviderSettings'
import { Switch } from './Switch'

const themeOptions: { value: ThemeMode; label: string; Icon: LucideIcon }[] = [
  { value: 'system', label: t('settings.themeSystem'), Icon: Monitor },
  { value: 'light', label: t('settings.themeLight'), Icon: Sun },
  { value: 'dark', label: t('settings.themeDark'), Icon: Moon },
]

export function SettingsSheet() {
  const open = useAppStore((state) => state.settingsOpen)
  const closeSettings = useAppStore((state) => state.closeSettings)
  const theme = useAppStore((state) => state.theme)
  const setTheme = useAppStore((state) => state.setTheme)
  const reduceTransparency = useAppStore(
    (state) => state.reduceTransparency,
  )
  const setReduceTransparency = useAppStore(
    (state) => state.setReduceTransparency,
  )
  const reduceMotion = useAppStore((state) => state.reduceMotion)
  const setReduceMotion = useAppStore((state) => state.setReduceMotion)
  const accent = useAppStore((state) => state.accent)
  const setAccent = useAppStore((state) => state.setAccent)
  const monthlyBudgetCny = useAppStore((state) => state.monthlyBudgetCny)
  const setMonthlyBudget = useAppStore((state) => state.setMonthlyBudget)
  const autoStart = useAppStore((state) => state.autoStart)
  const autoStartLoaded = useAppStore((state) => state.autoStartLoaded)
  const setAutoStart = useAppStore((state) => state.setAutoStart)
  const autoUpdate = useAppStore((state) => state.autoUpdate)
  const setAutoUpdate = useAppStore((state) => state.setAutoUpdate)
  const updateRepo = useAppStore((state) => state.updateRepo)
  const setUpdateRepo = useAppStore((state) => state.setUpdateRepo)
  const updateInfo = useAppStore((state) => state.updateInfo)
  const updateBusy = useAppStore((state) => state.updateBusy)
  const checkUpdates = useAppStore((state) => state.checkUpdates)
  const usage = useUsageStore((state) => state.summary)
  const [budgetDraft, setBudgetDraft] = useState(String(monthlyBudgetCny))
  const [repoDraft, setRepoDraft] = useState(updateRepo)
  const sheetRef = useRef<HTMLElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)
  const desktop = isTauriRuntime()

  useEffect(() => {
    if (!open) return
    setBudgetDraft(String(monthlyBudgetCny))
    setRepoDraft(updateRepo)
  }, [open, monthlyBudgetCny, updateRepo])

  const commitBudget = (): void => {
    const value = Number(budgetDraft)
    if (Number.isFinite(value) && value > 0) {
      setMonthlyBudget(value)
      setBudgetDraft(String(Math.max(1, Math.round(value))))
      return
    }
    setBudgetDraft(String(monthlyBudgetCny))
  }

  const commitRepo = (): void => {
    const repo = repoDraft.trim()
    setUpdateRepo(repo)
    setRepoDraft(repo)
  }

  const runCheck = (): void => {
    const repo = repoDraft.trim()
    setUpdateRepo(repo)
    void checkUpdates()
  }

  useEffect(() => {
    if (!open) return
    previousFocus.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
    const frame = window.requestAnimationFrame(() => sheetRef.current?.focus())
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') closeSettings()
      if (event.key !== 'Tab') return
      const focusables = sheetRef.current?.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      )
      if (!focusables || focusables.length === 0) return
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('keydown', onKey)
      previousFocus.current?.focus()
    }
  }, [open, closeSettings])

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="settings"
          className="sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={closeSettings}
          role="presentation"
        >
          <motion.section
            ref={sheetRef}
            className="sheet"
            role="dialog"
            aria-modal="true"
            aria-label={t('settings.title')}
            tabIndex={-1}
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.99 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sheet-head">
              <div>
                <div className="sheet-title">{t('settings.title')}</div>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={closeSettings}
                aria-label={t('settings.close')}
                title={t('settings.close')}
              >
                <X size={16} />
              </button>
            </div>

            <div className="sheet-body">
              <div className="setting-group">
                <div className="setting-group-title">
                  {t('settings.appearance')}
                </div>
                <div className="setting-row">
                  <div className="setting-copy">
                    <div className="setting-name">{t('settings.theme')}</div>
                  </div>
                  <div className="segmented">
                    {themeOptions.map(({ value, label, Icon }) => (
                      <button
                        key={value}
                        type="button"
                        className={theme === value ? 'is-active' : ''}
                        onClick={() => setTheme(value)}
                      >
                        <Icon size={12} />
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="setting-row">
                  <div className="setting-copy">
                    <div className="setting-name">
                      {t('settings.reduceTransparency')}
                    </div>
                  </div>
                  <Switch
                    checked={reduceTransparency}
                    onChange={setReduceTransparency}
                    label={t('settings.reduceTransparency')}
                  />
                </div>
                <div className="setting-row">
                  <div className="setting-copy">
                    <div className="setting-name">
                      {t('settings.reduceMotion')}
                    </div>
                  </div>
                  <Switch
                    checked={reduceMotion}
                    onChange={setReduceMotion}
                    label={t('settings.reduceMotion')}
                  />
                </div>
                <div className="setting-row">
                  <div className="setting-copy">
                    <div className="setting-name">
                      {t('settings.accent')}
                    </div>
                  </div>
                  <div className="swatches">
                    {ACCENT_IDS.map((id) => {
                      const preset = ACCENTS[id]
                      const active = accent === id
                      return (
                        <button
                          key={id}
                          type="button"
                          className={`swatch ${active ? 'is-active' : ''}`}
                          style={{ backgroundColor: preset.swatch }}
                          aria-label={preset.label}
                          aria-pressed={active}
                          title={preset.label}
                          onClick={() => setAccent(id)}
                        />
                      )
                    })}
                  </div>
                </div>
              </div>

              <div className="setting-group">
                <div className="setting-group-title">
                  {t('settings.models')}
                </div>
                <ProviderSettings />
              </div>

              <div className="setting-group">
                <div className="setting-group-title">
                  {t('settings.startup')}
                </div>
                {desktop ? (
                  <div className="setting-row">
                    <div className="setting-copy">
                      <div className="setting-name">
                        {t('settings.autostart')}
                      </div>
                    </div>
                    <Switch
                      checked={autoStart}
                      disabled={!autoStartLoaded}
                      onChange={(value) => void setAutoStart(value)}
                      label={t('settings.autostart')}
                    />
                  </div>
                ) : null}
                <div className="setting-row">
                  <div className="setting-copy">
                    <div className="setting-name">
                      {t('settings.autoUpdate')}
                    </div>
                  </div>
                  <Switch
                    checked={autoUpdate}
                    onChange={setAutoUpdate}
                    label={t('settings.autoUpdate')}
                  />
                </div>
                <div className="setting-row">
                  <div className="setting-copy">
                    <div className="setting-name">
                      {t('settings.updateRepo')}
                    </div>
                  </div>
                  <input
                    className="update-repo-input"
                    type="text"
                    value={repoDraft}
                    placeholder={t('settings.updateRepoPlaceholder')}
                    aria-label={t('settings.updateRepo')}
                    autoComplete="off"
                    spellCheck={false}
                    onChange={(event) => setRepoDraft(event.target.value)}
                    onBlur={commitRepo}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        commitRepo()
                      }
                    }}
                  />
                </div>
                <div className="setting-row">
                  <div className="setting-copy">
                    <div
                      className={`setting-name update-state${
                        updateInfo?.hasUpdate ? ' is-new' : ''
                      }`}
                    >
                      {updateInfo
                        ? updateInfo.hasUpdate
                          ? `${t('settings.newVersion')} v${updateInfo.latest}`
                          : t('settings.upToDate')
                        : ''}
                    </div>
                  </div>
                  <div className="update-actions">
                    {updateInfo?.hasUpdate && updateInfo.url ? (
                      <button
                        type="button"
                        className="btn btn-primary update-button"
                        onClick={() => void openExternal(updateInfo.url)}
                      >
                        <Download size={12} />
                        {t('settings.download')}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="btn update-button"
                      disabled={updateBusy}
                      onClick={runCheck}
                    >
                      {updateBusy ? (
                        <Loader2 size={12} className="spin" />
                      ) : (
                        <RefreshCw size={12} />
                      )}
                      {updateBusy
                        ? t('settings.checkingUpdate')
                        : t('settings.checkUpdate')}
                    </button>
                  </div>
                </div>
              </div>

              <div className="setting-group">
                <div className="setting-group-title">{t('settings.usage')}</div>
                <div className="setting-row">
                  <div className="setting-copy">
                    <div className="setting-name">{t('settings.budget')}</div>
                    <div className="setting-desc">
                      {t('settings.budgetHint')}
                    </div>
                  </div>
                  <input
                    className="budget-input"
                    type="number"
                    min={1}
                    step={1}
                    value={budgetDraft}
                    aria-label={t('settings.budget')}
                    onChange={(event) => setBudgetDraft(event.target.value)}
                    onBlur={commitBudget}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') commitBudget()
                    }}
                  />
                </div>
                <div className="usage-breakdown">
                  <div className="usage-breakdown-head">
                    <span>
                      {t('settings.usageMonth')} ·{' '}
                      {totalRequests(usage.month)} 次
                    </span>
                    <span>¥{totalCostCny(usage.month).toFixed(2)}</span>
                  </div>
                  {usage.month.length === 0 ? (
                    <div className="usage-empty">{t('settings.usageEmpty')}</div>
                  ) : (
                    usage.month.map((bucket) => (
                      <div
                        className="usage-line"
                        key={`${bucket.agent}-${bucket.model}`}
                      >
                        <span className="usage-line-name">
                          {getAgent(bucket.agent).name}
                          <em>{bucket.model}</em>
                        </span>
                        <span className="usage-line-meta">
                          {bucket.requests} 次 ·{' '}
                          {(
                            (bucket.inputTokens + bucket.outputTokens) /
                            1000
                          ).toFixed(1)}
                          k
                        </span>
                        <span className="usage-line-cost">
                          ¥{bucketCostCny(bucket).toFixed(2)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="setting-group">
                <div className="setting-group-title">{t('settings.about')}</div>
                <div className="about-box">
                  <div className="about-brand">
                    <BrandMark size={22} />
                    <span>TableX</span>
                  </div>
                  <div>TableX {APP_VERSION}</div>
                </div>
              </div>
            </div>
          </motion.section>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
