import { ChevronRight, FileText, Pencil, Target } from 'lucide-react'
import { useAppStore } from '../stores/useAppStore'

export function TaskCard() {
  const task = useAppStore((state) => state.taskSpec)
  const running = useAppStore((state) => state.runStatus === 'running')
  const setInspectorOpen = useAppStore((state) => state.setInspectorOpen)
  const setInspectorTab = useAppStore((state) => state.setInspectorTab)
  const openTaskSheet = useAppStore((state) => state.openTaskSheet)

  return (
    <div className="task-card glass-edge">
      <div className="task-icon">
        <Target size={18} />
      </div>
      <div className="task-body">
        <div className="task-kicker">任务</div>
        <div className="task-title">{task.title}</div>
        <div className="task-goal">{task.goal}</div>
        <div className="task-meta">
          <span>
            <FileText size={12} />
            {task.deliverable}
          </span>
        </div>
      </div>
      <div className="task-actions">
        <button
          type="button"
          className="icon-btn"
          onClick={openTaskSheet}
          disabled={running}
          title={running ? '运行中不可编辑任务' : '编辑任务'}
          aria-label="编辑任务"
        >
          <Pencil size={13} />
        </button>
        <button
          type="button"
          className="text-btn"
          onClick={() => {
            setInspectorOpen(true)
            setInspectorTab('task')
          }}
        >
          查看任务
          <ChevronRight size={13} />
        </button>
      </div>
    </div>
  )
}
