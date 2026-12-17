import { Check, Plus, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { getAgent } from '../data/cast'
import { t } from '../i18n/zh'
import type { RoomTemplate } from '../types'
import { useAppStore } from '../stores/useAppStore'
import { useProviderStore } from '../stores/useProviderStore'
import { Avatar } from './Avatar'

const TEMPLATES: { id: RoomTemplate; label: string; hint: string }[] = [
  { id: 'product', label: '方案评审', hint: '澄清 · 草稿 · 评审 · 交付' },
  { id: 'code', label: '代码评审', hint: '需求 · 设计 · 评审 · 交付' },
  { id: 'reading', label: '阅读拆解', hint: '焦点 · 提炼 · 质疑 · 交付' },
  { id: 'custom', label: '自定义', hint: '默认议程，稍后可编辑' },
]

export function CreateRoomSheet() {
  const open = useAppStore((state) => state.createRoomOpen)
  const closeCreateRoom = useAppStore((state) => state.closeCreateRoom)
  const createRoom = useAppStore((state) => state.createRoom)
  const roomsBusy = useAppStore((state) => state.roomsBusy)
  const models = useProviderStore((state) => state.models)
  const [title, setTitle] = useState('')
  const [goal, setGoal] = useState('')
  const [deliverable, setDeliverable] = useState('')
  const [memberIds, setMemberIds] = useState<string[]>([])
  const [template, setTemplate] = useState<RoomTemplate>('custom')

  useEffect(() => {
    if (!open) return
    setTitle('')
    setGoal('')
    setDeliverable('')
    setTemplate('custom')
    setMemberIds(useProviderStore.getState().models.map((entry) => entry.id))
  }, [open])

  const toggleMember = (id: string): void => {
    setMemberIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    )
  }

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') closeCreateRoom()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, closeCreateRoom])

  const submit = (): void => {
    if (roomsBusy) return
    void createRoom({ title, goal, deliverable, memberIds, template })
  }

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="create-room-sheet"
          className="sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={closeCreateRoom}
          role="presentation"
        >
          <motion.section
            className="sheet task-sheet"
            role="dialog"
            aria-modal="true"
            aria-label={t('createRoom.title')}
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.99 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sheet-head">
              <div>
                <div className="sheet-title">{t('createRoom.title')}</div>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={closeCreateRoom}
                aria-label={t('common.close')}
                title={t('common.close')}
              >
                <X size={16} />
              </button>
            </div>

            <div className="sheet-body">
              <div className="task-form">
                <label className="provider-field">
                  <span className="provider-field-label">
                    {t('createRoom.name')}
                  </span>
                  <input
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder={t('createRoom.namePlaceholder')}
                    maxLength={40}
                    autoFocus
                  />
                </label>

                <label className="provider-field">
                  <span className="provider-field-label">
                    {t('createRoom.goal')}
                  </span>
                  <textarea
                    rows={3}
                    value={goal}
                    onChange={(event) => setGoal(event.target.value)}
                    placeholder={t('createRoom.goalPlaceholder')}
                    maxLength={600}
                  />
                </label>

                <label className="provider-field">
                  <span className="provider-field-label">
                    {t('createRoom.deliverable')}
                  </span>
                  <input
                    value={deliverable}
                    onChange={(event) => setDeliverable(event.target.value)}
                    placeholder={t('createRoom.deliverablePlaceholder')}
                    maxLength={120}
                  />
                </label>

                <div className="provider-field">
                  <span className="provider-field-label">议程模板</span>
                  <div className="template-grid">
                    {TEMPLATES.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={template === item.id}
                        className={`template-card${template === item.id ? ' is-selected' : ''}`}
                        onClick={() => setTemplate(item.id)}
                      >
                        <span className="template-card-name">{item.label}</span>
                        <span className="template-card-hint">{item.hint}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="provider-field">
                  <div className="provider-field-head">
                    <span className="provider-field-label">
                      {t('createRoom.members')}
                    </span>
                    <span className="create-room-count">
                      {memberIds.length} / {models.length}
                    </span>
                  </div>
                  <div className="private-picker-list create-room-members">
                    {models.map((entry) => {
                      const selected = memberIds.includes(entry.id)
                      const member = getAgent(entry.id)
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          aria-pressed={selected}
                          className={`private-picker-item${selected ? ' is-selected' : ''}`}
                          onClick={() => toggleMember(entry.id)}
                        >
                          <Avatar author={entry.id} size="sm" />
                          <span className="private-picker-copy">
                            <span className="private-picker-name">
                              {member.name}
                            </span>
                            <span className="private-picker-model">
                              {entry.model || member.model}
                            </span>
                          </span>
                          {selected ? (
                            <Check
                              size={14}
                              className="private-picker-icon is-check"
                            />
                          ) : (
                            <Plus
                              size={14}
                              className="private-picker-icon"
                            />
                          )}
                        </button>
                      )
                    })}
                  </div>
                  {models.length === 0 ? (
                    <div className="private-picker-empty">
                      {t('createRoom.membersEmpty')}
                    </div>
                  ) : null}
                  {memberIds.length > 0 ? (
                    <div className="roster-preview" aria-label="专家阵容预览">
                      {memberIds.map((id) => {
                        const member = getAgent(id)
                        const isHost = member.role.includes('主持')
                        return (
                          <span className="roster-preview-item" key={id}>
                            <Avatar author={id} size="xs" />
                            <span>{member.name}</span>
                            <span className="roster-preview-role">
                              {isHost ? '主持' : member.role || '成员'}
                            </span>
                          </span>
                        )
                      })}
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="task-form-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={submit}
                  disabled={roomsBusy}
                >
                  {t('createRoom.create')}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={closeCreateRoom}
                >
                  {t('createRoom.cancel')}
                </button>
              </div>
            </div>
          </motion.section>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
