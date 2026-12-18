import { MessageSquarePlus, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect } from 'react'
import { getAgent } from '../data/cast'
import { t } from '../i18n/zh'
import { useAppStore } from '../stores/useAppStore'
import { useProviderStore } from '../stores/useProviderStore'
import type { AgentId } from '../types'
import { Avatar } from './Avatar'

export function PrivateChatSheet() {
  const open = useAppStore((state) => state.privatePickerOpen)
  const close = useAppStore((state) => state.closePrivatePicker)
  const setView = useAppStore((state) => state.setView)
  const models = useProviderStore((state) => state.models)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, close])

  const start = (agentId: AgentId): void => {
    setView({ kind: 'private', agentId })
    close()
  }

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="private-chat-sheet"
          className="sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={close}
          role="presentation"
        >
          <motion.section
            className="sheet private-sheet"
            role="dialog"
            aria-modal="true"
            aria-label={t('nav.startPrivate')}
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.99 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sheet-head">
              <div className="sheet-title">{t('nav.startPrivate')}</div>
              <button
                type="button"
                className="icon-btn"
                onClick={close}
                aria-label={`${t('common.close')}${t('nav.startPrivate')}`}
                title={`${t('common.close')}${t('nav.startPrivate')}`}
              >
                <X size={16} />
              </button>
            </div>

            <div className="sheet-body">
              <div className="private-picker-list">
                {models.map((entry) => {
                  const agent = getAgent(entry.id)
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      className="private-picker-item"
                      onClick={() => start(entry.id)}
                    >
                      <Avatar author={entry.id} size="sm" />
                      <span className="private-picker-copy">
                        <span className="private-picker-name">
                          {agent.name}
                        </span>
                        <span className="private-picker-model">
                          {entry.model || agent.model}
                        </span>
                      </span>
                      <MessageSquarePlus
                        size={14}
                        className="private-picker-icon"
                      />
                    </button>
                  )
                })}
              </div>
              {models.length === 0 ? (
                <div className="private-picker-empty">
                  {t('nav.noPrivateMembers')}
                </div>
              ) : null}
            </div>
          </motion.section>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
