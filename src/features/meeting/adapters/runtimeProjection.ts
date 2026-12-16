import type { ScopedRecord } from '../types'

/**
 * Scope boundary for Runtime data. A record enters the current meeting only
 * when it carries a matching `roomId`; a recorded `runId` must also match
 * when the caller supplies one. Records without a roomId are never promoted
 * into the current meeting, even if the global array happens to hold them.
 */
export function recordMatchesScope(
  record: ScopedRecord,
  roomId: string,
  runId?: string,
): boolean {
  if (!record.roomId || record.roomId !== roomId) return false
  if (runId && record.runId && record.runId !== runId) return false
  return true
}

/** Project only the records reliably tied to the given meeting scope. */
export function projectScoped<T extends ScopedRecord>(
  records: T[],
  roomId: string,
  runId?: string,
): T[] {
  return records.filter((record) => recordMatchesScope(record, roomId, runId))
}
