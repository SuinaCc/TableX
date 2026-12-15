import { describe, expect, it } from 'vitest'
import {
  MAX_AGENDA_ROUNDS,
  MIN_AGENDA_ROUNDS,
  agendaForTemplate,
  defaultAgenda,
  normalizeAgenda,
} from './agenda'
import type { AgendaRound } from '../types'

function r(partial: Partial<AgendaRound>): AgendaRound {
  return {
    id: 'x',
    title: '轮次',
    instruction: '指令',
    speakers: 'all',
    targets: [],
    deliver: false,
    ...partial,
  }
}

describe('normalizeAgenda', () => {
  it('clamps to at least the minimum number of rounds', () => {
    const agenda = normalizeAgenda({ rounds: [r({ id: 'a' })] })
    expect(agenda.rounds.length).toBe(MIN_AGENDA_ROUNDS)
  })

  it('clamps to the maximum number of rounds', () => {
    const many = Array.from({ length: MAX_AGENDA_ROUNDS + 5 }, (_, i) =>
      r({ id: `r${i}`, title: `T${i}` }),
    )
    const agenda = normalizeAgenda({ rounds: many })
    expect(agenda.rounds.length).toBe(MAX_AGENDA_ROUNDS)
  })

  it('marks exactly one deliver round and forces it to be last', () => {
    const agenda = normalizeAgenda({
      rounds: [
        r({ id: 'a', deliver: true }),
        r({ id: 'b', deliver: false }),
        r({ id: 'c', deliver: false }),
      ],
    })
    const delivers = agenda.rounds.filter((item) => item.deliver)
    expect(delivers).toHaveLength(1)
    expect(agenda.rounds[agenda.rounds.length - 1].deliver).toBe(true)
  })

  it('dedupes round ids', () => {
    const agenda = normalizeAgenda({
      rounds: [r({ id: 'same' }), r({ id: 'same' }), r({ id: 'same' })],
    })
    const ids = agenda.rounds.map((item) => item.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('keeps selected targets only when they are current members', () => {
    const agenda = normalizeAgenda(
      {
        rounds: [
          r({ id: 's', speakers: 'selected', targets: ['claude', 'ghost'] }),
          r({ id: 'd', deliver: true }),
        ],
      },
      ['claude', 'gpt'],
    )
    expect(agenda.rounds[0].speakers).toBe('selected')
    expect(agenda.rounds[0].targets).toEqual(['claude'])
  })

  it('keeps targets when no member list is provided (load path)', () => {
    const agenda = normalizeAgenda({
      rounds: [
        r({ id: 's', speakers: 'selected', targets: ['claude', 'gpt'] }),
        r({ id: 'd', deliver: true }),
      ],
    })
    expect(agenda.rounds[0].targets).toEqual(['claude', 'gpt'])
  })
})

describe('agenda presets', () => {
  it('default agenda ends with a deliver round', () => {
    const agenda = defaultAgenda()
    expect(agenda.rounds[agenda.rounds.length - 1].deliver).toBe(true)
    expect(agenda.rounds.filter((item) => item.deliver)).toHaveLength(1)
  })

  it('each template yields a valid agenda with a distinct agenda for code', () => {
    for (const template of ['product', 'code', 'reading', 'custom'] as const) {
      const agenda = agendaForTemplate(template)
      expect(agenda.rounds.length).toBeGreaterThanOrEqual(MIN_AGENDA_ROUNDS)
      expect(agenda.rounds[agenda.rounds.length - 1].deliver).toBe(true)
    }
    expect(agendaForTemplate('code').rounds[0].title).not.toBe(
      agendaForTemplate('product').rounds[0].title,
    )
  })
})
