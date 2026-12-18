import { Pencil, Plus, X } from 'lucide-react'
import { getAgent } from '../data/cast'
import { t } from '../i18n/zh'
import { useAppStore } from '../stores/useAppStore'
import { useProviderStore } from '../stores/useProviderStore'
import { Avatar } from './Avatar'
import { AgendaEditor } from './AgendaEditor'

export function TaskTab() {
  const models = useProviderStore((state) => state.models)
  const budgetUsed = useAppStore((state) => state.budgetUsed)
  const task = useAppStore((state) => state.taskSpec)
  const runCost = useAppStore((state) => state.runCost)
  const rosterIds = useAppStore((state) => state.roomMembers)
  const running = useAppStore((state) => state.runStatus === 'running')
  const followUpBusy = useAppStore((state) => state.followUpBusy)
  const rosterBusy = running || followUpBusy
  const roster = rosterIds.flatMap((id) =>
    models.filter((entry) => entry.id === id),
  )
  const openTaskSheet = useAppStore((state) => state.openTaskSheet)
  const openInvitePicker = useAppStore((state) => state.openInvitePicker)
  const removeRoomMember = useAppStore((state) => state.removeRoomMember)
  const openSettings = useAppStore((state) => state.openSettings)
  const percent = Math.min(
    100,
    Math.round((budgetUsed / task.budgetTokens) * 100),
  )
  const cost = runCost.toFixed(2)

  return (
    <>
      <div className="inspector-section">
        <div className="inspector-label-row">
          <span className="inspector-label">{t('inspector.goal')}</span>
          <button
            type="button"
            className="text-btn"
            onClick={openTaskSheet}
            disabled={running}
            title={running ? '运行中不可编辑任务' : '编辑任务'}
          >
            <Pencil size={11} />
            编辑
          </button>
        </div>
        <div className="inspector-title-text">{task.title}</div>
        <div className="inspector-text">{task.goal}</div>
        <div className="chip-list">
          {task.constraints.map((constraint) => (
            <span className="chip" key={constraint}>
              {constraint}
            </span>
          ))}
        </div>
        <div className="inspector-sub">
          <span className="inspector-sub-label">
            {t('inspector.deliverableType')}
          </span>
          <span>{task.deliverable}</span>
        </div>
      </div>

      <div className="inspector-section">
        <div className="inspector-label">{t('inspector.budget')}</div>
        <div className="budget-row">
          <span>{t('inspector.used')}</span>
          <span className="budget-value">
            {budgetUsed.toLocaleString()} /{' '}
            {task.budgetTokens.toLocaleString()}
          </span>
        </div>
        <div className="budget-bar">
          <span className="budget-fill" style={{ width: `${percent}%` }} />
        </div>
        <div className="budget-meta">
          <span>{percent}%</span>
          <span>
            {t('inspector.estimatedCost')} ≈ ¥{cost}
          </span>
        </div>
      </div>

      <AgendaEditor />

      <div className="inspector-section">
        <div className="inspector-label-row">
          <span className="inspector-label">{t('inspector.members')}</span>
          <button
            type="button"
            className="text-btn"
            onClick={openInvitePicker}
            disabled={rosterBusy}
            title={
              rosterBusy ? t('room.rosterBusy') : t('room.inviteTitle')
            }
          >
            <Plus size={11} />
            {t('room.invite')}
          </button>
        </div>
        {roster.map((entry) => {
          const agent = getAgent(entry.id)
          return (
            <div className="member-row" key={entry.id}>
              <Avatar author={entry.id} size="xs" />
              <div className="member-copy">
                <div className="member-name">{agent.name}</div>
                <div className="member-model">
                  {entry.model || agent.model}
                </div>
              </div>
              <div className="member-actions">
                <button
                  type="button"
                  className="member-action"
                  onClick={() => openSettings(entry.id, 'models')}
                  title={t('room.editMember')}
                  aria-label={t('room.editMember')}
                >
                  <Pencil size={11} />
                </button>
                <button
                  type="button"
                  className="member-action is-danger"
                  onClick={() => void removeRoomMember(entry.id)}
                  disabled={rosterBusy}
                  title={t('room.removeMember')}
                  aria-label={t('room.removeMember')}
                >
                  <X size={12} />
                </button>
              </div>
            </div>
          )
        })}
        {roster.length === 0 ? (
          <div className="member-empty">{t('room.noMembers')}</div>
        ) : null}
        <div className="member-manage">
          <button
            type="button"
            className="text-btn"
            onClick={() => openSettings(undefined, 'models')}
          >
            {t('room.configureModels')}
          </button>
        </div>
      </div>
    </>
  )
}
