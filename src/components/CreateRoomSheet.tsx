import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  Code2,
  MessageSquare,
  Plus,
  Users,
  X,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { getAgent } from '../data/cast'
import { t } from '../i18n/zh'
import type { RoomTemplate } from '../types'
import { useAppStore } from '../stores/useAppStore'
import { useProviderStore } from '../stores/useProviderStore'
import { Avatar } from './Avatar'
import { IconTile, type IconTileTone } from './IconTile'

const TEMPLATES: {
  id: RoomTemplate
  label: string
  hint: string
  rounds: string[]
  tone: IconTileTone
  Icon: typeof Users
}[] = [
  {
    id: 'product',
    label: '产品评审',
    hint: '澄清目标 → 独立方案 → 交叉评审 → 收敛交付',
    rounds: ['澄清与计划', '独立初稿', '交叉评审', '收敛交付'],
    tone: 'accent',
    Icon: Users,
  },
  {
    id: 'code',
    label: '代码方案',
    hint: '需求边界 → 独立设计 → 代码评审 → 交付',
    rounds: ['需求与边界', '独立设计', '代码评审', '收敛交付'],
    tone: 'blue',
    Icon: Code2,
  },
  {
    id: 'reading',
    label: '阅读提炼',
    hint: '明确焦点 → 独立提炼 → 交叉质疑 → 交付',
    rounds: ['明确焦点', '独立提炼', '交叉质疑', '收敛交付'],
    tone: 'gold',
    Icon: BookOpen,
  },
  {
    id: 'custom',
    label: '自定义',
    hint: '默认四轮议程，创建后可自由编辑',
    rounds: ['澄清与计划', '独立初稿', '交叉评审', '收敛交付'],
    tone: 'neutral',
    Icon: MessageSquare,
  },
]

export function CreateRoomSheet() {
  const open = useAppStore((state) => state.createRoomOpen)
  const closeCreateRoom = useAppStore((state) => state.closeCreateRoom)
  const createRoom = useAppStore((state) => state.createRoom)
  const roomsBusy = useAppStore((state) => state.roomsBusy)
  const models = useProviderStore((state) => state.models)
  const [step, setStep] = useState<0 | 1>(0)
  const [title, setTitle] = useState('')
  const [goal, setGoal] = useState('')
  const [deliverable, setDeliverable] = useState('')
  const [memberIds, setMemberIds] = useState<string[]>([])
  const [template, setTemplate] = useState<RoomTemplate>('product')
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const [errors, setErrors] = useState<{
    title?: string
    goal?: string
    members?: string
  }>({})
  const titleRef = useRef<HTMLInputElement>(null)
  const goalRef = useRef<HTMLTextAreaElement>(null)
  const membersRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    setStep(0)
    setTitle('')
    setGoal('')
    setDeliverable('')
    setTemplate('product')
    setAdvancedOpen(false)
    setErrors({})
    setMemberIds(useProviderStore.getState().models.map((entry) => entry.id))
  }, [open])

  const toggleMember = (id: string): void => {
    setMemberIds((current) => {
      const next = current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
      // Keep the canonical list order: the roster order is the speaking order,
      // so unchecking and re-checking a member must not move them to the end.
      const order = useProviderStore.getState().models.map((entry) => entry.id)
      return [...next].sort((a, b) => order.indexOf(a) - order.indexOf(b))
    })
    setErrors((current) => ({ ...current, members: undefined }))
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
    const next: { title?: string; goal?: string; members?: string } = {}
    if (!title.trim()) next.title = t('createRoom.nameRequired')
    if (!goal.trim()) next.goal = t('createRoom.goalRequired')
    if (memberIds.length === 0) next.members = t('createRoom.membersRequired')
    setErrors(next)
    if (next.title) {
      titleRef.current?.focus()
      return
    }
    if (next.goal) {
      goalRef.current?.focus()
      return
    }
    if (next.members) {
      membersRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      membersRef.current?.querySelector<HTMLElement>('button')?.focus()
      return
    }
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
            className="sheet task-sheet create-room-sheet"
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
                aria-label={t('createRoom.close')}
                title={t('createRoom.close')}
              >
                <X size={16} />
              </button>
            </div>

            <div className="sheet-body">
              <div className="create-steps" aria-label="创建步骤">
                <span className={`create-step ${step === 0 ? 'is-now' : 'is-done'}`}>
                  <i>{step === 0 ? '1' : <Check size={11} />}</i>
                  选择模板
                </span>
                <span className="create-step-line" />
                <span className={`create-step ${step === 1 ? 'is-now' : ''}`}>
                  <i>2</i>
                  设定目标
                </span>
              </div>

              {step === 0 ? (
                <div className="create-step-panel">
                  <div className="template-grid">
                    {TEMPLATES.map((item) => {
                      const selected = template === item.id
                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-pressed={selected}
                          className={`template-card${selected ? ' is-selected' : ''}`}
                          onClick={() => setTemplate(item.id)}
                          onDoubleClick={() => setStep(1)}
                        >
                          <IconTile tone={item.tone} size="lg">
                            <item.Icon size={20} />
                          </IconTile>
                          <span className="template-card-copy">
                            <span className="template-card-name">{item.label}</span>
                            <span className="template-card-hint">{item.hint}</span>
                            <span className="template-card-rounds">
                              {item.rounds.map((round) => (
                                <em key={round}>{round}</em>
                              ))}
                            </span>
                          </span>
                          <span className="template-card-check" aria-hidden="true">
                            {selected ? <Check size={12} strokeWidth={2.4} /> : null}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                  <div className="sheet-actions">
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={closeCreateRoom}
                    >
                      {t('createRoom.cancel')}
                    </button>
                    <span className="sheet-actions-spacer" />
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => setStep(1)}
                    >
                      下一步 · 设定目标
                    </button>
                  </div>
                </div>
              ) : (
                <div className="task-form create-step-panel">
                  <label
                    className={`provider-field${errors.title ? ' is-invalid' : ''}`}
                  >
                    <span className="provider-field-label">
                      {t('createRoom.name')}
                    </span>
                    <input
                      ref={titleRef}
                      value={title}
                      onChange={(event) => {
                        setTitle(event.target.value)
                        if (errors.title) {
                          setErrors((current) => ({
                            ...current,
                            title: undefined,
                          }))
                        }
                      }}
                      placeholder={t('createRoom.namePlaceholder')}
                      maxLength={40}
                      aria-invalid={Boolean(errors.title)}
                      autoFocus
                    />
                    {errors.title ? (
                      <span className="field-error" role="alert">
                        {errors.title}
                      </span>
                    ) : null}
                  </label>

                  <label
                    className={`provider-field${errors.goal ? ' is-invalid' : ''}`}
                  >
                    <span className="provider-field-label">
                      {t('createRoom.goal')}
                    </span>
                    <textarea
                      ref={goalRef}
                      rows={3}
                      value={goal}
                      onChange={(event) => {
                        setGoal(event.target.value)
                        if (errors.goal) {
                          setErrors((current) => ({
                            ...current,
                            goal: undefined,
                          }))
                        }
                      }}
                      placeholder={t('createRoom.goalPlaceholder')}
                      maxLength={600}
                      aria-invalid={Boolean(errors.goal)}
                    />
                    {errors.goal ? (
                      <span className="field-error" role="alert">
                        {errors.goal}
                      </span>
                    ) : null}
                  </label>

                  <div className="provider-field">
                    <div className="provider-field-head">
                      <span className="provider-field-label">
                        {t('createRoom.members')}
                      </span>
                      <span className="create-room-count">
                        {memberIds.length} / {models.length}
                      </span>
                    </div>
                    <span className="provider-field-hint">
                      {t('createRoom.orderHint')}
                    </span>
                    <div
                      ref={membersRef}
                      className={`private-picker-list create-room-members${
                        errors.members ? ' is-invalid' : ''
                      }`}
                    >
                      {models.map((entry) => {
                        const selected = memberIds.includes(entry.id)
                        const seat = memberIds.indexOf(entry.id)
                        const member = getAgent(entry.id)
                        const isHost = member.role.includes('主持')
                        const roleLabel = isHost ? '主持' : member.role || '成员'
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
                                {roleLabel} · {entry.model || member.model}
                              </span>
                            </span>
                            {selected ? (
                              <span
                                className="private-picker-order"
                                aria-label={`第 ${seat + 1} 位发言`}
                              >
                                {seat + 1}
                              </span>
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
                    {errors.members ? (
                      <span className="field-error" role="alert">
                        {errors.members}
                      </span>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    className="create-advanced-toggle"
                    aria-expanded={advancedOpen}
                    onClick={() => setAdvancedOpen((value) => !value)}
                  >
                    <ChevronDown
                      size={14}
                      className={advancedOpen ? 'is-open' : ''}
                    />
                    高级设置 · 期望交付物
                  </button>
                  {advancedOpen ? (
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
                  ) : null}

                  <div className="sheet-actions">
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => setStep(0)}
                    >
                      <ChevronLeft size={14} />
                      上一步
                    </button>
                    <span className="sheet-actions-spacer" />
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={submit}
                      disabled={roomsBusy}
                    >
                      {t('createRoom.create')}并进入圆桌
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.section>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
