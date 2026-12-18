import { ArrowRight, Target } from 'lucide-react'
import { useAppStore } from '../stores/useAppStore'
import { IconTile } from './IconTile'

/**
 * Single-line task strip replacing the old task card. The goal stays visible
 * without competing with the meeting stage; details live in the task sheet.
 */
export function TaskStrip() {
  const task = useAppStore((state) => state.taskSpec)
  const running = useAppStore((state) => state.runStatus === 'running')
  const setInspectorOpen = useAppStore((state) => state.setInspectorOpen)
  const setInspectorTab = useAppStore((state) => state.setInspectorTab)
  const openTaskSheet = useAppStore((state) => state.openTaskSheet)

  return (
    <div className="task-strip">
      <IconTile tone="accent" size="sm">
        <Target size={13} />
      </IconTile>
      <button
        type="button"
        className="task-strip-main"
        onClick={openTaskSheet}
        disabled={running}
        title={running ? '运行中不可编辑任务' : '查看或编辑任务'}
      >
        <span className="task-strip-label">任务目标</span>
        <span className="task-strip-text">{task.goal || task.title}</span>
      </button>
      <button
        type="button"
        className="task-strip-link"
        onClick={() => {
          setInspectorOpen(true)
          setInspectorTab('task')
        }}
      >
        查看任务
        <ArrowRight size={13} />
      </button>
    </div>
  )
}
