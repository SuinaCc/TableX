/**
 * Phase 6: result verification and cross-review model.
 *
 * A review belongs to a task and a reviewer Agent; findings carry severity so
 * the delivery gate can block on blockers while surfacing minor notes.
 */

export type ReviewSeverity = 'blocker' | 'major' | 'minor' | 'nit'

export interface Finding {
  id: string
  severity: ReviewSeverity
  message: string
  sourceRef?: string
}

export type ReviewVerdict = 'approved' | 'changes_required'

export interface ReviewRecord {
  id: string
  targetTaskId: string
  reviewerAgentId: string
  findings: Finding[]
  verdict: ReviewVerdict
  createdAt: number
}
