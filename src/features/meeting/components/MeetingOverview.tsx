import { ArrowUpRight } from 'lucide-react'
import { t } from '../../../i18n/zh'
import { useAppStore } from '../../../stores/useAppStore'
import { useRuntimeStore } from '../../../stores/useRuntimeStore'
import { phaseTitle } from '../../../data/agenda'
import { projectScoped } from '../adapters/runtimeProjection'

/**
 * Inspector default view: a meeting overview built only from real state —
 * task spec, agenda, deliverable, whiteboard and scoped Runtime records.
 * Sections with no real data are hidden rather than filled with placeholders.
 */
export function MeetingOverview() {
  const task = useAppStore((state) => state.taskSpec)
  const agenda = useAppStore((state) => state.agenda)
  const phaseIndex = useAppStore((state) => state.phaseIndex)
  const deliverable = useAppStore((state) => state.runDeliverable)
  const whiteboard = useAppStore((state) => state.whiteboard)
  const activeRoomId = useAppStore((state) => state.activeRoomId)
  const runId = useAppStore((state) => state.runId)
  const runStatus = useAppStore((state) => state.runStatus)

  const positions = useRuntimeStore((state) => state.positions)
  const disagreements = useRuntimeStore((state) => state.disagreements)
  const decisions = useRuntimeStore((state) => state.decisions)

  const scope = activeRoomId ?? ''
  const scopedPositions = projectScoped(positions, scope, runId ?? undefined)
  const scopedDisagreements = projectScoped(disagreements, scope, runId ?? undefined)
  const scopedDecisions = projectScoped(decisions, scope, runId ?? undefined)

  const currentTitle =
    phaseIndex >= 0 && agenda.rounds[phaseIndex]
      ? phaseTitle(agenda.rounds[phaseIndex], phaseIndex).title
      : null

  const conclusions = whiteboard.filter((item) => item.category === '决策')
  const openDisagreements = whiteboard.filter(
    (item) => item.category === '分歧',
  )
  const todos = whiteboard.filter((item) => item.category === '待办')
  const risks = whiteboard.filter((item) => item.category === '约束')

  // Jump to a real timeline element by its source message id when available.
  const jumpTo = (id?: string): void => {
    if (!id) return
    const target =
      document.getElementById(`msg-${id}`) ??
      document.querySelector(`[data-event-id="${id}"]`)
    if (!target) return
    const reduce =
      document.documentElement.dataset.motion === 'reduced' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' })
    target.classList.add('is-flash')
    window.setTimeout(() => target.classList.remove('is-flash'), 1200)
  }

  const hasStructured =
    scopedPositions.length + scopedDisagreements.length + scopedDecisions.length > 0

  return (
    <div className="meeting-overview">
      {/* Goal — always present from the real task spec. */}
      <section className="overview-section">
        <span className="overview-kicker">{t('inspector.goal')}</span>
        <div className="overview-primary">{task.goal || task.title}</div>
      </section>

      {/* Current stage, derived from the real agenda index. */}
      {currentTitle ? (
        <section className="overview-section">
          <span className="overview-kicker">{t('inspector.phases')}</span>
          <div className="overview-primary">{currentTitle}</div>
        </section>
      ) : null}

      {/* Conclusion — the real deliverable summary, traceable to its card. */}
      {deliverable ? (
        <section className="overview-section">
          <span className="overview-kicker">核心结论</span>
          <div className="overview-primary is-conclusion">{deliverable.summary}</div>
          <button type="button" className="overview-jump" onClick={() => jumpTo()}>
            查看交付物 <ArrowUpRight size={12} />
          </button>
        </section>
      ) : null}

      {/* Key positions — real scoped Runtime records only. */}
      {scopedPositions.length > 0 ? (
        <section className="overview-section">
          <span className="overview-kicker">关键观点</span>
          <ul className="overview-list">
            {scopedPositions.map((item) => (
              <li key={item.id}>{item.position}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Unresolved disagreements — whiteboard + real scoped records. */}
      {openDisagreements.length > 0 || scopedDisagreements.length > 0 ? (
        <section className="overview-section">
          <span className="overview-kicker">未解决分歧</span>
          {openDisagreements.map((item) => (
            <div className="overview-disagreement" key={item.id}>
              {item.text}
            </div>
          ))}
          {scopedDisagreements.map((item) => (
            <div className="overview-disagreement" key={item.id}>
              {item.topic}
            </div>
          ))}
        </section>
      ) : null}

      {/* Risks / constraints to verify — from the real whiteboard. */}
      {risks.length > 0 ? (
        <section className="overview-section">
          <span className="overview-kicker">风险 / 待验证</span>
          <ul className="overview-list">
            {risks.map((item) => (
              <li key={item.id}>{item.text}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Decisions + todos + deliverable actions. */}
      {conclusions.length > 0 || todos.length > 0 || deliverable ? (
        <section className="overview-section">
          <span className="overview-kicker">待办 / 交付物</span>
          {conclusions.map((item) => (
            <div className="overview-primary" key={item.id}>
              {item.text}
            </div>
          ))}
          {(todos.length > 0 || deliverable) && (
            <ul className="overview-list">
              {todos.map((item) => (
                <li key={item.id}>{item.text}</li>
              ))}
              {deliverable ? <li>{deliverable.filename}</li> : null}
            </ul>
          )}
        </section>
      ) : null}

      {/* Structured decisions from Runtime, if any were actually recorded. */}
      {scopedDecisions.length > 0 ? (
        <section className="overview-section">
          <span className="overview-kicker">{t('inspector.decisions')}</span>
          <ul className="overview-list">
            {scopedDecisions.map((item) => (
              <li key={item.id}>{item.summary}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {!deliverable && !hasStructured && whiteboard.length === 0 ? (
        <section className="overview-section">
          <span className="overview-kicker">会议概览</span>
          <div className="overview-primary is-muted">
            {runStatus === 'idle'
              ? '会议开始后，结论、分歧和待办会在这里沉淀。'
              : runStatus === 'running'
                ? '讨论进行中，结论与分歧会在这里逐步呈现。'
                : runStatus === 'done'
                  ? '会议已完成，暂无可汇总的结论。'
                  : '本次运行没有产生结论；可重新运行或继续追问。'}
          </div>
        </section>
      ) : null}
    </div>
  )
}
