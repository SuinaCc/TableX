import { describe, expect, it } from 'vitest'
import {
  costCnyFor,
  modelCount,
  priceFor,
  summarizeRecords,
  totalCostCny,
  totalRequests,
  type UsageRecord,
} from './usage'

describe('priceFor', () => {
  it('matches a known model case-insensitively', () => {
    expect(priceFor('claude', 'Claude-Opus-5-5')).toEqual({
      input: 4,
      output: 20,
    })
  })

  it('falls back to the provider default for unknown models', () => {
    expect(priceFor('gpt', 'some-proxy-model')).toEqual({ input: 2, output: 8 })
  })
})

describe('costCnyFor', () => {
  it('prices per million tokens and converts to CNY', () => {
    const cost = costCnyFor(
      'claude',
      'claude-opus-5-5',
      1_000_000,
      1_000_000,
    )
    expect(cost).toBeCloseTo((4 + 20) * 7.2, 6)
  })

  it('never returns a negative cost', () => {
    expect(costCnyFor('gemini', 'gemini-2.5-pro', -10, -10)).toBe(0)
  })
})

describe('summarizeRecords', () => {
  const records: UsageRecord[] = [
    {
      agent: 'claude',
      model: 'claude-opus-5-5',
      inputTokens: 100,
      outputTokens: 50,
      source: 'room',
      createdAt: '2026-12-01T10:00:00.000Z',
    },
    {
      agent: 'claude',
      model: 'claude-opus-5-5',
      inputTokens: 200,
      outputTokens: 100,
      source: 'private',
      createdAt: '2026-12-02T10:00:00.000Z',
    },
    {
      agent: 'gpt',
      model: 'gpt-4.1',
      inputTokens: 400,
      outputTokens: 200,
      source: 'room',
      createdAt: '2026-12-02T11:00:00.000Z',
    },
    {
      agent: 'gpt',
      model: 'gpt-4.1',
      inputTokens: 999,
      outputTokens: 999,
      source: 'room',
      createdAt: '2026-11-01T10:00:00.000Z',
    },
  ]

  it('filters by time and groups by agent and model', () => {
    const buckets = summarizeRecords(records, '2026-12-01T00:00:00.000Z')
    expect(buckets).toHaveLength(2)
    const claude = buckets.find((bucket) => bucket.agent === 'claude')
    expect(claude).toMatchObject({
      inputTokens: 300,
      outputTokens: 150,
      requests: 2,
    })
    expect(totalRequests(buckets)).toBe(3)
    expect(modelCount(buckets)).toBe(2)
    expect(totalCostCny(buckets)).toBeGreaterThan(0)
  })

  it('sorts buckets by total tokens descending', () => {
    const buckets = summarizeRecords(records, '2026-12-01T00:00:00.000Z')
    expect(buckets.map((bucket) => bucket.agent)).toEqual(['gpt', 'claude'])
  })
})
