import { ArrowDown, ArrowUp, Trash2, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { t } from '../i18n/zh'
import { useAppStore } from '../stores/useAppStore'

export function RoomAdminSheet() {
  const adminRoomId = useAppStore((state) => state.adminRoomId)
  const rooms = useAppStore((state) => state.rooms)
  const activeRoomId = useAppStore((state) => state.activeRoomId)
  const runStatus = useAppStore((state) => state.runStatus)
  const followUpBusy = useAppStore((state) => state.followUpBusy)
  const closeRoomAdmin = useAppStore((state) => state.closeRoomAdmin)
  const renameRoom = useAppStore((state) => state.renameRoom)
  const deleteRoom = useAppStore((state) => state.deleteRoom)
  const moveRoom = useAppStore((state) => state.moveRoom)
  const room = rooms.find((entry) => entry.id === adminRoomId)
  const [name, setName] = useState('')
  const [confirming, setConfirming] = useState(false)

  useEffect(() => {
    if (!room) return
    setName(room.title)
    setConfirming(false)
  }, [room?.id, room?.title])

  useEffect(() => {
    if (!room) return
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') closeRoomAdmin()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [room, closeRoomAdmin])

  if (!room) return null

  const index = rooms.findIndex((entry) => entry.id === room.id)
  const canMoveUp = index > 0
  const canMoveDown = index >= 0 && index < rooms.length - 1
  const busy =
    room.id === activeRoomId && (runStatus === 'running' || followUpBusy)
  const lastRoom = rooms.length <= 1

  const save = (): void => {
    void renameRoom(room.id, name)
  }

  const remove = (): void => {
    if (!confirming) {
      setConfirming(true)
      return
    }
    void deleteRoom(room.id)
  }

  return (
    <AnimatePresence>
      <motion.div
        key="room-admin-sheet"
        className="sheet-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={closeRoomAdmin}
        role="presentation"
      >
        <motion.section
          className="sheet task-sheet"
          role="dialog"
          aria-modal="true"
          aria-label={t('room.admin.title')}
          initial={{ opacity: 0, y: 14, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.99 }}
          transition={{ type: 'spring', stiffness: 320, damping: 30 }}
          onClick={(event) => event.stopPropagation()}
        >
          <div className="sheet-head">
            <div>
              <div className="sheet-title">{t('room.admin.title')}</div>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={closeRoomAdmin}
              aria-label={`${t('common.close')}${t('room.admin.title')}`}
              title={`${t('common.close')}${t('room.admin.title')}`}
            >
              <X size={16} />
            </button>
          </div>

          <div className="sheet-body">
            <div className="room-admin">
              <label className="provider-field">
                <span className="provider-field-label">
                  {t('room.admin.name')}
                </span>
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') save()
                  }}
                  maxLength={40}
                  autoFocus
                />
              </label>

              <div className="room-admin-order">
                <button
                  type="button"
                  className="btn"
                  disabled={!canMoveUp}
                  onClick={() => {
                    const previous = rooms[index - 1]
                    if (previous) void moveRoom(room.id, previous.id)
                  }}
                >
                  <ArrowUp size={13} />
                  {t('room.admin.up')}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={!canMoveDown}
                  onClick={() => {
                    const next = rooms[index + 1]
                    if (next) void moveRoom(room.id, next.id)
                  }}
                >
                  <ArrowDown size={13} />
                  {t('room.admin.down')}
                </button>
              </div>

              <div className="task-form-actions">
                <button type="button" className="btn btn-ghost" onClick={closeRoomAdmin}>
                  {t('createRoom.cancel')}
                </button>
                <button type="button" className="btn btn-primary" onClick={save}>
                  {t('room.admin.save')}
                </button>
              </div>

              <div className="room-admin-danger">
                {confirming ? (
                  <div className="room-admin-confirm">
                    {t('room.admin.deleteConfirm')}
                  </div>
                ) : null}
                <div className="room-admin-danger-row">
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={remove}
                    disabled={busy || lastRoom}
                  >
                    <Trash2 size={13} />
                    {confirming
                      ? t('room.admin.deleteAction')
                      : t('room.admin.delete')}
                  </button>
                  {confirming ? (
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => setConfirming(false)}
                    >
                      {t('createRoom.cancel')}
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </motion.section>
      </motion.div>
    </AnimatePresence>
  )
}
