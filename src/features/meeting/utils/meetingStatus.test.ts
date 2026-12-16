import { describe, expect, it } from 'vitest'
import { deriveMeetingStatus, isTerminalStatus } from './meetingStatus'

describe('meeting status derivation', () => {
  it('maps each RunStatus to a display status without changing the machine', () => {
    expect(deriveMeetingStatus({ runStatus: 'idle' })).toBe('idle')
    expect(deriveMeetingStatus({ runStatus: 'running' })).toBe('discussing')
    expect(deriveMeetingStatus({ runStatus: 'running', waitingForInput: true })).toBe('waiting')
    expect(deriveMeetingStatus({ runStatus: 'done' })).toBe('done')
    expect(deriveMeetingStatus({ runStatus: 'stopped' })).toBe('stopped')
    expect(deriveMeetingStatus({ runStatus: 'error' })).toBe('error')
  })

  it('treats done, stopped and error as terminal', () => {
    expect(isTerminalStatus('done')).toBe(true)
    expect(isTerminalStatus('stopped')).toBe(true)
    expect(isTerminalStatus('error')).toBe(true)
    expect(isTerminalStatus('discussing')).toBe(false)
    expect(isTerminalStatus('waiting')).toBe(false)
  })
})
