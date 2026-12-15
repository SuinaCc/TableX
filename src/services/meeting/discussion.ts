import type {
  Disagreement,
  DiscussionPosition,
  MeetingDecision,
} from './types'

function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function cleanList(items: string[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const raw of items) {
    const item = raw.trim()
    if (!item || seen.has(item)) continue
    seen.add(item)
    result.push(item)
  }
  return result
}

export type PositionDraft = Omit<DiscussionPosition, 'id'>

/** Add a validated position; evidence and confidence are normalized. */
export function recordPosition(
  positions: DiscussionPosition[],
  draft: PositionDraft,
): DiscussionPosition[] {
  const memberId = draft.memberId.trim()
  const topic = draft.topic.trim()
  const position = draft.position.trim()
  if (!memberId || !topic || !position) return positions

  const confidence =
    typeof draft.confidence === 'number' && Number.isFinite(draft.confidence)
      ? Math.min(1, Math.max(0, draft.confidence))
      : undefined

  const next: DiscussionPosition = {
    id: uid(),
    memberId,
    topic,
    position,
    evidence: cleanList(draft.evidence),
    ...(confidence === undefined ? {} : { confidence }),
  }
  return [...positions, next]
}

/** Open a disagreement for a topic; position ids are de-duplicated. */
export function openDisagreement(
  disagreements: Disagreement[],
  topic: string,
  positionIds: string[],
): Disagreement[] {
  const cleanedTopic = topic.trim()
  const positions = cleanList(positionIds)
  if (!cleanedTopic || positions.length < 2) return disagreements

  const existing = disagreements.find(
    (item) => item.topic === cleanedTopic && item.status === 'open',
  )
  if (existing) {
    return disagreements.map((item) =>
      item.id === existing.id
        ? { ...item, positions: cleanList([...item.positions, ...positions]) }
        : item,
    )
  }

  return [
    ...disagreements,
    { id: uid(), topic: cleanedTopic, positions, status: 'open' },
  ]
}

/** Resolve an open disagreement; an empty resolution leaves it unresolved. */
export function resolveDisagreement(
  disagreements: Disagreement[],
  id: string,
  resolution: string,
): Disagreement[] {
  const summary = resolution.trim()
  return disagreements.map((item) => {
    if (item.id !== id) return item
    return summary
      ? { ...item, status: 'resolved', resolution: summary }
      : { ...item, status: 'unresolved' }
  })
}

export interface DecisionInput {
  summary: string
  acceptedPositions: string[]
  rejectedPositions: string[]
  unresolvedIssues: string[]
  actionItems: string[]
  /** Valid position ids accepted by the current position list. */
  validPositionIds: Set<string>
}

/**
 * Assemble a decision. Accepted/rejected references to unknown positions are
 * dropped so the decision cannot point at a position that was never recorded.
 */
export function buildDecision(input: DecisionInput): MeetingDecision {
  const known = (ids: string[]): string[] =>
    cleanList(ids).filter((id) => input.validPositionIds.has(id))

  return {
    id: uid(),
    summary: input.summary.trim(),
    acceptedPositions: known(input.acceptedPositions),
    rejectedPositions: known(input.rejectedPositions),
    unresolvedIssues: cleanList(input.unresolvedIssues),
    actionItems: cleanList(input.actionItems),
  }
}
