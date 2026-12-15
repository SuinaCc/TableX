import type { Finding, ReviewRecord, ReviewSeverity, ReviewVerdict } from './types'

function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

const SEVERITY_RANK: Record<ReviewSeverity, number> = {
  blocker: 0,
  major: 1,
  minor: 2,
  nit: 3,
}

export function createReview(
  targetTaskId: string,
  reviewerAgentId: string,
  now: number = Date.now(),
): ReviewRecord {
  return {
    id: uid(),
    targetTaskId,
    reviewerAgentId,
    findings: [],
    verdict: 'changes_required',
    createdAt: now,
  }
}

export function addFinding(
  review: ReviewRecord,
  finding: Omit<Finding, 'id'>,
): ReviewRecord {
  const message = finding.message.trim()
  if (!message) return review
  const next: Finding = { id: uid(), ...finding, message }
  return { ...review, findings: [...review.findings, next] }
}

export function setVerdict(review: ReviewRecord, verdict: ReviewVerdict): ReviewRecord {
  return { ...review, verdict }
}

export function summarizeFindings(review: ReviewRecord): Record<ReviewSeverity, number> {
  const summary: Record<ReviewSeverity, number> = { blocker: 0, major: 0, minor: 0, nit: 0 }
  for (const finding of review.findings) summary[finding.severity] += 1
  return summary
}

/** A review passes only when approved and free of blocker findings. */
export function reviewPasses(review: ReviewRecord): boolean {
  return review.verdict === 'approved' && !review.findings.some((f) => f.severity === 'blocker')
}

/** Delivery gate: every review must pass; an empty review list blocks delivery. */
export function gateReviews(reviews: ReviewRecord[]): boolean {
  if (reviews.length === 0) return false
  return reviews.every(reviewPasses)
}

export function severityRank(severity: ReviewSeverity): number {
  return SEVERITY_RANK[severity]
}
