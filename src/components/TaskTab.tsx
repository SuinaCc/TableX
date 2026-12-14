import { Check, Circle, Pencil } from 'lucide-react'
import { getAgent } from '../data/cast'
import { phases } from '../data/phases'
import { t } from '../i18n/zh'
import { useAppStore } from '../stores/useAppStore'
import { useProviderStore } from '../stores/useProviderStore'
import { Avatar } from './Avatar'

export function TaskTab() {
  const configs = useProviderStore((state) => state.configs)
  const models = useProviderStore((state) => state.models)
  const phaseIndex = useAppStore((state) => state.phaseIndex)
  const finished = useAppStore((state) => state.finished)
  const budgetUsed = useAppStore((state) => state.budgetUsed)
  const task = useAppStore((state) => state.taskSpec)
  const runCost = useAppStore((state) => state.runCost)
  const running = useAppStore((state) => state.runStatus === 'running')
  const openTaskSheet = useAppStore((state) => state.openTaskSheet)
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
        <div className="inspector-label">{t('inspector.phases')}</div>
        <div className="phase-list">
          {phases.map((phase, index) => {
            const done = finished || index < phaseIndex
            const active = !finished && index === phaseIndex
            return (
              <div
                key={phase.round}
                className={`phase-item ${done ? 'is-done' : ''} ${
                  active ? 'is-active' : ''
                }`}
              >
                <span className="phase-icon">
                  {done ? (
                    <Check size={9} />
                  ) : active ? (
                    <span className="phase-pulse" />
                  ) : (
                    <Circle size={6} />
                  )}
                </span>
                <span className="phase-copy">
                  <span className="phase-round">{phase.round}</span>
                  <span className="phase-name">{phase.title}</span>
                </span>
              </div>
            )
          })}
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

      <div className="inspector-section">
        <div className="inspector-label">{t('inspector.members')}</div>
        {models.map((entry) => {
          const agent = getAgent(entry.id)
          return (
            <div className="member-row" key={entry.id}>
              <Avatar author={entry.id} size="xs" />
              <div className="member-copy">
                <div className="member-name">{agent.name}</div>
                <div className="member-role">{agent.role}</div>
              </div>
              <span className="member-model">
                {configs[entry.id]?.model || agent.model}
              </span>
            </div>
          )
        })}
      </div>

    </>
  )
}
