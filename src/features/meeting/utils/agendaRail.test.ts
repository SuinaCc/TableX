import { describe, expect, it } from 'vitest'
import { agendaStepStates } from './agendaRail'

describe('agendaStepStates', () => {
  it('marks every step upcoming before the meeting starts', () => {
    expect(agendaStepStates(4, -1, 'idle')).toEqual([
      'upcoming',
      'upcoming',
      'upcoming',
      'upcoming',
    ])
  })

  it('marks earlier steps done and the current one now while running', () => {
    expect(agendaStepStates(4, 1, 'running')).toEqual([
      'done',
      'now',
      'upcoming',
      'upcoming',
    ])
  })

  it('keeps the interrupted step paused after a stop or error', () => {
    expect(agendaStepStates(4, 2, 'stopped')).toEqual([
      'done',
      'done',
      'paused',
      'upcoming',
    ])
    expect(agendaStepStates(4, 0, 'error')).toEqual([
      'paused',
      'upcoming',
      'upcoming',
      'upcoming',
    ])
  })

  it('marks every step done once the meeting completes', () => {
    expect(agendaStepStates(4, 3, 'done')).toEqual(['done', 'done', 'done', 'done'])
  })
})
