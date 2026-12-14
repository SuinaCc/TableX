import { X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { t } from '../i18n/zh'
import { useAppStore } from '../stores/useAppStore'

type Draft = {
  title: string
  goal: string
  deliverable: string
  constraints: string
  budgetTokens: string
}

function draftFromTask(task: {
  title: string
  goal: string
  deliverable: string
  constraints: string[]
  budgetTokens: number
}): Draft {
  return {
    title: task.title,
    goal: task.goal,
    deliverable: task.deliverable,
    constraints: task.constraints.join('\n'),
    budgetTokens: String(task.budgetTokens),
  }
}

export function TaskSheet() {
  const open = useAppStore((state) => state.taskSheetOpen)
  const closeTaskSheet = useAppStore((state) => state.closeTaskSheet)
  const updateTask = useAppStore((state) => state.updateTask)
  const task = useAppStore((state) => state.taskSpec)
  const running = useAppStore((state) => state.runStatus === 'running')
  const showToast = useAppStore((state) => state.showToast)
  const [draft, setDraft] = useState<Draft>(() => draftFromTask(task))

  useEffect(() => {
    if (open) setDraft(draftFromTask(task))
  }, [open, task])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') closeTaskSheet()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, closeTaskSheet])

  const patch = (key: keyof Draft, value: string): void => {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  const save = (): void => {
    if (running) return
    const title = draft.title.trim()
    const goal = draft.goal.trim()
    if (!title || !goal) {
      showToast('任务标题和目标不能为空')
      return
    }
    const budget = Number.parseInt(draft.budgetTokens, 10)
    updateTask({
      title,
      goal,
      deliverable: draft.deliverable.trim() || 'Markdown 交付物',
      constraints: draft.constraints
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean),
      budgetTokens: Number.isFinite(budget) ? budget : task.budgetTokens,
    })
    closeTaskSheet()
    showToast('任务已保存，下一轮运行生效')
  }

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="task-sheet"
          className="sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={closeTaskSheet}
          role="presentation"
        >
          <motion.section
            className="sheet task-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="编辑任务"
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.99 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sheet-head">
              <div>
                <div className="sheet-title">编辑任务</div>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={closeTaskSheet}
                aria-label={t('common.close')}
                title={t('common.close')}
              >
                <X size={16} />
              </button>
            </div>

            <div className="sheet-body">
              {running ? (
                <div className="task-sheet-note">
                  圆桌正在运行，停止后才能修改任务。
                </div>
              ) : null}

              <div className="task-form">
                <label className="provider-field">
                  <span className="provider-field-label">任务标题</span>
                  <input
                    value={draft.title}
                    onChange={(event) => patch('title', event.target.value)}
                    maxLength={80}
                  />
                </label>

                <label className="provider-field">
                  <span className="provider-field-label">目标</span>
                  <textarea
                    rows={3}
                    value={draft.goal}
                    onChange={(event) => patch('goal', event.target.value)}
                    maxLength={600}
                  />
                </label>

                <label className="provider-field">
                  <span className="provider-field-label">期望交付物</span>
                  <input
                    value={draft.deliverable}
                    onChange={(event) =>
                      patch('deliverable', event.target.value)
                    }
                    maxLength={120}
                  />
                </label>

                <label className="provider-field">
                  <span className="provider-field-label">
                    约束 <em>每行一条</em>
                  </span>
                  <textarea
                    rows={4}
                    value={draft.constraints}
                    onChange={(event) =>
                      patch('constraints', event.target.value)
                    }
                  />
                </label>

                <label className="provider-field">
                  <span className="provider-field-label">
                    Token 预算 <em>达到上限会停止</em>
                  </span>
                  <input
                    type="number"
                    min={2000}
                    step={1000}
                    value={draft.budgetTokens}
                    onChange={(event) =>
                      patch('budgetTokens', event.target.value)
                    }
                  />
                </label>
              </div>

              <div className="task-form-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={save}
                  disabled={running}
                >
                  保存任务
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={closeTaskSheet}
                >
                  取消
                </button>
              </div>
            </div>
          </motion.section>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
