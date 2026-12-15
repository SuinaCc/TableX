import { describe, expect, it } from 'vitest'
import {
  addFinding,
  createReview,
  gateReviews,
  setVerdict,
  summarizeFindings,
} from './review'

describe('cross-review gate', () => {
  it('blocks on blocker findings even when approved', () => {
    let review = createReview('task-1', 'agent-a')
    review = addFinding(review, { severity: 'blocker', message: '接口未实现' })
    review = setVerdict(review, 'approved')

    expect(review.findings).toHaveLength(1)
    expect(gateReviews([review])).toBe(false)
  })

  it('passes an approved review without blockers', () => {
    let review = createReview('task-2', 'agent-b')
    review = addFinding(review, { severity: 'minor', message: '命名可优化' })
    review = setVerdict(review, 'approved')

    expect(gateReviews([review])).toBe(true)
  })

  it('blocks delivery when there are no reviews yet', () => {
    expect(gateReviews([])).toBe(false)
  })

  it('summarizes findings by severity', () => {
    let review = createReview('task-3', 'agent-c')
    review = addFinding(review, { severity: 'major', message: '缺测试' })
    review = addFinding(review, { severity: 'major', message: '错误处理缺失' })
    review = addFinding(review, { severity: 'nit', message: '注释' })

    expect(summarizeFindings(review)).toEqual({ blocker: 0, major: 2, minor: 0, nit: 1 })
  })
})
