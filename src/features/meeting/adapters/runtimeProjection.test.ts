import { describe, expect, it } from 'vitest'
import { projectScoped, recordMatchesScope } from './runtimeProjection'
import type { ScopedRecord } from '../types'

describe('runtime scope projection', () => {
  it('keeps records matching the room and drops other-room records', () => {
    const records = [
      { id: 'a', roomId: 'room-1' },
      { id: 'b', roomId: 'room-2' },
      { id: 'c' },
    ]

    expect(projectScoped(records, 'room-1').map((item) => item.id)).toEqual(['a'])
    expect(recordMatchesScope(records[2], 'room-1')).toBe(false)
  })

  it('matches runId only when the record carries one', () => {
    const matched = { id: 'a', roomId: 'room-1', runId: 'run-1' }
    const otherRun = { id: 'b', roomId: 'room-1', runId: 'run-2' }
    const noRun = { id: 'c', roomId: 'room-1' }

    expect(recordMatchesScope(matched, 'room-1', 'run-1')).toBe(true)
    expect(recordMatchesScope(otherRun, 'room-1', 'run-1')).toBe(false)
    expect(recordMatchesScope(noRun, 'room-1', 'run-1')).toBe(true)
  })

  it('does not promote unscoped records into a meeting', () => {
    const unscoped: ScopedRecord[] = [{ roomId: undefined }]
    expect(projectScoped(unscoped, 'room-1')).toHaveLength(0)
  })
})
