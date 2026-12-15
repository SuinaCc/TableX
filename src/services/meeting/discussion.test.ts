import { describe, expect, it } from 'vitest'
import {
  buildDecision,
  openDisagreement,
  recordPosition,
  resolveDisagreement,
} from './discussion'

describe('recordPosition', () => {
  it('normalizes evidence and clamps confidence', () => {
    const [position] = recordPosition([], {
      memberId: ' architect ',
      topic: '数据层',
      position: 'SQLite 本地优先',
      evidence: ['  约束 ', '', '约束'],
      confidence: 1.4,
    })

    expect(position.memberId).toBe('architect')
    expect(position.evidence).toEqual(['约束'])
    expect(position.confidence).toBe(1)
  })

  it('rejects a position missing a required field', () => {
    const positions = recordPosition([], {
      memberId: '',
      topic: '数据层',
      position: '方案',
      evidence: [],
    })
    expect(positions).toHaveLength(0)
  })
})

describe('openDisagreement', () => {
  it('records conflicting positions and merges an existing open topic', () => {
    let disagreements = openDisagreement([], '数据层', ['p1', 'p2'])
    expect(disagreements).toHaveLength(1)
    expect(disagreements[0].status).toBe('open')

    disagreements = openDisagreement(disagreements, '数据层', ['p2', 'p3'])
    expect(disagreements).toHaveLength(1)
    expect(disagreements[0].positions).toEqual(['p1', 'p2', 'p3'])
  })

  it('ignores a disagreement with fewer than two positions', () => {
    expect(openDisagreement([], '主题', ['p1'])).toHaveLength(0)
  })
})

describe('resolveDisagreement', () => {
  it('marks resolved with a resolution and unresolved without one', () => {
    const [open] = openDisagreement([], '主题', ['p1', 'p2'])
    const resolved = resolveDisagreement([open], open.id, '采用方案 A')
    expect(resolved[0].status).toBe('resolved')
    expect(resolved[0].resolution).toBe('采用方案 A')

    const unresolved = resolveDisagreement([open], open.id, '   ')
    expect(unresolved[0].status).toBe('unresolved')
  })
})

describe('buildDecision', () => {
  it('keeps only recorded position references and cleans lists', () => {
    const decision = buildDecision({
      summary: '首版只做本地圆桌',
      acceptedPositions: ['p1', 'missing', 'p1'],
      rejectedPositions: ['missing-2'],
      unresolvedIssues: ['', '云端协作时机'],
      actionItems: ['  补审计测试', ''],
      validPositionIds: new Set(['p1']),
    })

    expect(decision.acceptedPositions).toEqual(['p1'])
    expect(decision.rejectedPositions).toEqual([])
    expect(decision.unresolvedIssues).toEqual(['云端协作时机'])
    expect(decision.actionItems).toEqual(['补审计测试'])
    expect(decision.id).toBeTruthy()
  })
})
