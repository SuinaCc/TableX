import { UserPlus, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect } from 'react'
import { getAgent } from '../data/cast'
import { t } from '../i18n/zh'
import { useAppStore } from '../stores/useAppStore'
import { useProviderStore } from '../stores/useProviderStore'
import { Avatar } from './Avatar'

export function InviteMemberSheet() {
  const open = useAppStore((state) => state.invitePickerOpen)
  const close = useAppStore((state) => state.closeInvitePicker)
  const roster = useAppStore((state) => state.roomMembers)
  const inviteMember = useAppStore((state) => state.inviteMember)
  const openSettings = useAppStore((state) => state.openSettings)
  const models = useProviderStore((state) => state.models)
  const available = models.filter((entry) => !roster.includes(entry.id))

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, close])

  const configure = (): void => {
    close()
    openSettings(undefined, 'models')
  }

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="invite-member-sheet"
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
            aria-label={t('room.inviteTitle')}
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.99 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sheet-head">
              <div className="sheet-title">{t('room.inviteTitle')}</div>
              <button
                type="button"
                className="icon-btn"
                onClick={close}
                aria-label={`${t('common.close')}${t('room.inviteTitle')}`}
                title={`${t('common.close')}${t('room.inviteTitle')}`}
              >
                <X size={16} />
              </button>
            </div>

            <div className="sheet-body">
              <div className="private-picker-list">
                {available.map((entry) => {
                  const agent = getAgent(entry.id)
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      className="private-picker-item"
                      onClick={() => void inviteMember(entry.id)}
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
                      <UserPlus
                        size={14}
                        className="private-picker-icon"
                      />
                    </button>
                  )
                })}
              </div>
              {available.length === 0 ? (
                <div className="private-picker-empty">
                  {models.length === 0
                    ? t('room.noModels')
                    : t('room.inviteAll')}
                </div>
              ) : null}
              {available.length === 0 ? (
                <div className="invite-footer">
                  <button
                    type="button"
                    className="text-btn"
                    onClick={configure}
                  >
                    {t('room.configureModels')}
                  </button>
                </div>
              ) : null}
            </div>
          </motion.section>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
