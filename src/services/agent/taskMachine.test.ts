import { describe, expect, it } from 'vitest'
import {
  applyTaskEvent,
  createTask,
  delegateTask,
  dependenciesSatisfied,
  hasCycle,
  selectReadyTasks,
} from './taskMachine'

function run(taskId: string, events: Parameters<typeof applyTaskEvent>[1][]) {
  let current = createTask({ title: 'T', description: 'D' })
  current = { ...current, id: taskId }
  for (const event of events) {
    const result = applyTaskEvent(current, event)
    expect(result.ok, result.reason).toBe(true)
    current = result.task
  }
  return current
}

describe('task lifecycle', () => {
  it('walks pending → ready → running → completed', () => {
    const task = run('t1', [
      { type: 'markReady' },
      { type: 'start' },
      { type: 'complete', result: 'done' },
    ])
    expect(task.status).toBe('completed')
    expect(task.result).toBe('done')
    expect(task.error).toBeUndefined()
  })

  it('supports waiting, retry after failure and cancellation', () => {
    const waiting = run('t2', [{ type: 'markReady' }, { type: 'start' }, { type: 'wait' }])
    expect(waiting.status).toBe('waiting')

    const resumed = applyTaskEvent(waiting, { type: 'resume' }).task
    expect(resumed.status).toBe('running')

    const failed = applyTaskEvent(resumed, { type: 'fail', error: 'timeout' }).task
    expect(failed.status).toBe('failed')
    expect(failed.error).toBe('timeout')

    const retried = applyTaskEvent(failed, { type: 'resume' }).task
    expect(retried.status).toBe('pending')

    const cancelled = applyTaskEvent(retried, { type: 'cancel' }).task
    expect(cancelled.status).toBe('cancelled')
  })

  it('rejects transitions out of terminal states', () => {
    const completed = run('t3', [{ type: 'markReady' }, { type: 'start' }, { type: 'complete' }])
    const rejected = applyTaskEvent(completed, { type: 'start' })
    expect(rejected.ok).toBe(false)
    expect(rejected.task.status).toBe('completed')
  })

  it('rejects cancelling an already cancelled task', () => {
    const cancelled = run('t4', [{ type: 'cancel' }])
    expect(applyTaskEvent(cancelled, { type: 'cancel' }).ok).toBe(false)
  })
})

describe('dependency scheduling', () => {
  it('blocks a dependent until its dependency completes', () => {
    const dep = createTask({ title: 'dep', description: 'D' })
    const dependent = createTask({
      title: 'dependent',
      description: 'D',
      dependencies: [dep.id],
    })

    expect(dependenciesSatisfied(dependent, [dep, dependent])).toBe(false)
    expect(selectReadyTasks([dep, dependent]).map((t) => t.id)).toEqual([dep.id])

    const completedDep = applyTaskEvent(
      applyTaskEvent(applyTaskEvent(dep, { type: 'markReady' }).task, { type: 'start' }).task,
      { type: 'complete' },
    ).task

    expect(selectReadyTasks([completedDep, dependent]).map((t) => t.id)).toEqual([dependent.id])
  })
})

describe('structured delegation', () => {
  it('binds a subtask to its parent and assigned agent, preserving acceptance criteria', () => {
    const parent = createTask({
      title: '父任务',
      description: 'D',
      acceptanceCriteria: ['通过测试'],
    })
    const child = delegateTask(parent, 'agent-b', {
      title: '子任务',
      description: '子项',
      acceptanceCriteria: ['输出报告'],
    })

    expect(child.parentTaskId).toBe(parent.id)
    expect(child.assignedAgentId).toBe('agent-b')
    expect(child.acceptanceCriteria).toEqual(['输出报告'])
  })
})

describe('task tree', () => {
  it('detects a parent cycle', () => {
    const parent = createTask({ title: 'p', description: 'D' })
    const child = createTask({ title: 'c', description: 'D', parentTaskId: parent.id })
    const cycledParent = { ...parent, parentTaskId: child.id }

    expect(hasCycle([parent, child])).toBe(false)
    expect(hasCycle([cycledParent, child])).toBe(true)
  })
})
