import { beforeEach, describe, expect, it } from 'vitest'
import { useRuntimeStore } from './useRuntimeStore'

describe('runtime store composition', () => {
  beforeEach(() => {
    useRuntimeStore.getState().resetRuntime()
  })

  it('records meeting positions, disagreements and a validated decision', () => {
    const store = useRuntimeStore.getState()
    store.recordPosition({ memberId: 'claude', topic: '数据层', position: 'SQLite', evidence: [] })
    store.recordPosition({ memberId: 'gpt', topic: '数据层', position: '文件优先', evidence: [] })
    const [p1, p2] = useRuntimeStore.getState().positions

    store.openDisagreement('数据层', [p1.id, p2.id])
    expect(useRuntimeStore.getState().disagreements).toHaveLength(1)

    store.resolveDisagreement(useRuntimeStore.getState().disagreements[0].id, '采用 SQLite')
    store.buildDecision({
      summary: '本地优先',
      acceptedPositions: [p1.id, 'missing'],
      rejectedPositions: [],
      unresolvedIssues: [],
      actionItems: [],
    })

    const decision = useRuntimeStore.getState().decisions[0]
    expect(decision.acceptedPositions).toEqual([p1.id])
  })

  it('drives a task through its lifecycle and reports ready tasks', () => {
    const store = useRuntimeStore.getState()
    const task = store.createTask({ title: '调研', description: '收集资料' })
    expect(store.readyTasks().map((item) => item.id)).toEqual([task.id])

    expect(store.applyTaskEvent(task.id, { type: 'markReady' })).toBe(true)
    expect(store.applyTaskEvent(task.id, { type: 'start' })).toBe(true)
    expect(store.applyTaskEvent(task.id, { type: 'complete', result: '报告' })).toBe(true)
    expect(store.readyTasks()).toHaveLength(0)
  })

  it('blocks delivery without reviews, passes an approved minor review, blocks on blockers', () => {
    const store = useRuntimeStore.getState()
    expect(store.deliveryAllowed()).toBe(false)

    const reviewId = store.addReview('task-1', 'agent-a')
    store.addReviewFinding(reviewId, { severity: 'minor', message: '命名优化' })
    store.setReviewVerdict(reviewId, 'approved')
    expect(store.deliveryAllowed()).toBe(true)
  })

  it('keeps blocker findings from passing the gate', () => {
    const store = useRuntimeStore.getState()
    const reviewId = store.addReview('task-2', 'agent-b')
    store.addReviewFinding(reviewId, { severity: 'blocker', message: '接口缺失' })
    store.setReviewVerdict(reviewId, 'approved')
    expect(store.deliveryAllowed()).toBe(false)
  })

  it('remembers and recalls scoped memory, and forgets entries', () => {
    const store = useRuntimeStore.getState()
    const entry = store.remember('project', 'stack', { content: 'React + Tauri', tags: ['stack'] })
    expect(store.recall({ scope: 'project' })).toHaveLength(1)
    store.forget(entry.id)
    expect(store.recall({})).toHaveLength(0)
  })

  it('registers tools and skills and toggles skill state', () => {
    const store = useRuntimeStore.getState()
    const ok = store.registerTool(
      { id: 'read-files', name: '读取文件', description: 'read', inputSchema: {}, permission: 'read' },
      async () => 'ok',
    )
    expect(ok).toBe(true)
    expect(useRuntimeStore.getState().toolDefinitions).toHaveLength(1)

    const skill = {
      id: 'review',
      name: '代码审查',
      description: 'review',
      version: '1.0.0',
      enabled: true,
      conditions: [],
      requiredTools: ['read-files'],
      inputs: [],
      outputs: [],
      steps: [{ id: 's1', title: '审查', description: 'check', dependsOn: [] }],
    }
    expect(store.registerSkill(skill)).toBe(true)
    expect(store.toggleSkill(skill.id, false)).toBe(true)
    expect(useRuntimeStore.getState().skillDefinitions[0].enabled).toBe(false)
  })
})
