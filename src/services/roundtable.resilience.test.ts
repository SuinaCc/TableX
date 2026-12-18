import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Agenda, AgentId, TaskSpec } from '../types'
import type { StreamRequest } from './providers/types'
import { runRoundtable, type RoundtableEvent } from './roundtable'

const mockState = vi.hoisted(() => ({
  failAgents: new Set<string>(),
  emptyAgents: new Set<string>(),
  failDeliver: false,
}))

vi.mock('./providers', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./providers')>()
  return {
    ...actual,
    streamProvider: vi.fn(async (agent: AgentId, request: StreamRequest) => {
      const deliver = request.maxTokens === 2000
      if (mockState.failDeliver && deliver) {
        throw new Error('主持人交付失败')
      }
      if (mockState.failAgents.has(agent)) {
        throw new Error('网页版没有产生新回复')
      }
      if (mockState.emptyAgents.has(agent)) {
        // Mimics a provider that "succeeds" without streaming any usable text.
        request.handlers.onReplace?.('   ')
        return
      }
      const text = deliver
        ? '# 交付物\n> 一句话摘要\n\n## 结论\n最终方案'
        : `来自 ${agent} 的发言`
      request.handlers.onDelta(text)
      request.handlers.onUsage?.({ inputTokens: 10, outputTokens: 12 })
    }),
  }
})

const task: TaskSpec = {
  title: '容错测试',
  goal: '验证单个成员失败不会拖垮整场会议',
  deliverable: '方案',
  constraints: [],
  budgetTokens: 10000,
}

const configs = {
  claude: { apiKey: 'k', model: 'm', baseUrl: 'https://example.com' },
  gpt: { apiKey: 'k', model: 'm', baseUrl: 'https://example.com' },
  gemini: { apiKey: 'k', model: 'm', baseUrl: 'https://example.com' },
}

const agenda: Agenda = {
  version: 1,
  rounds: [
    {
      id: 'draft',
      title: '独立初稿',
      instruction: '起草',
      speakers: 'all',
      targets: [],
      deliver: false,
    },
    {
      id: 'deliver',
      title: '收敛与交付',
      instruction: '交付',
      speakers: 'host',
      targets: [],
      deliver: true,
    },
  ],
}

function collect(): { events: RoundtableEvent[]; emit: (event: RoundtableEvent) => void } {
  const events: RoundtableEvent[] = []
  return { events, emit: (event) => events.push(event) }
}

function run(agendaValue: Agenda = agenda) {
  const { events, emit } = collect()
  const result = runRoundtable({
    task,
    configs,
    participants: ['claude', 'gpt', 'gemini'],
    host: 'claude',
    agenda: agendaValue,
    signal: new AbortController().signal,
    userNotes: () => [],
    emit,
  })
  return { result, events }
}

describe('runRoundtable failure resilience', () => {
  beforeEach(() => {
    mockState.failAgents = new Set()
    mockState.emptyAgents = new Set()
    mockState.failDeliver = false
  })

  it('keeps the meeting going when one member fails and still delivers', async () => {
    mockState.failAgents = new Set(['gemini'])
    const { result, events } = run()
    expect(await result).toEqual({ status: 'done' })

    const conductor = events
      .filter((event) => event.type === 'conductor')
      .map((event) => event.text)
    expect(conductor.some((text) => text.includes('Gemini 本轮发言失败'))).toBe(true)

    const finished = events
      .filter((event) => event.type === 'messageEnd')
      .map((event) => event.agent)
    expect(finished).toContain('claude')
    expect(finished).toContain('gpt')
    expect(finished).not.toContain('gemini')
    expect(events.some((event) => event.type === 'deliverable')).toBe(true)

    // The failed turn must tell the store to drop its placeholder bubble, and
    // that placeholder must never receive a messageEnd.
    const failures = events.filter((event) => event.type === 'messageFail')
    expect(failures.map((event) => event.agent)).toContain('gemini')
    const failedIds = new Set(failures.map((event) => event.id))
    expect(
      events.some(
        (event) => event.type === 'messageEnd' && failedIds.has(event.id),
      ),
    ).toBe(false)
  })

  it('treats a blank reply as a failed turn instead of an empty bubble', async () => {
    mockState.emptyAgents = new Set(['gpt'])
    const { result, events } = run()
    expect(await result).toEqual({ status: 'done' })

    const failures = events.filter((event) => event.type === 'messageFail')
    expect(failures.map((event) => event.agent)).toEqual(['gpt'])
    const blankIds = new Set(failures.map((event) => event.id))
    expect(
      events.some(
        (event) => event.type === 'messageEnd' && blankIds.has(event.id),
      ),
    ).toBe(false)
    const conductor = events
      .filter((event) => event.type === 'conductor')
      .map((event) => event.text)
    expect(conductor.some((text) => text.includes('GPT 本轮发言失败'))).toBe(true)
  })

  it('stops with reason failed when every member fails a round', async () => {
    mockState.failAgents = new Set(['claude', 'gpt', 'gemini'])
    const { result, events } = run()
    expect(await result).toEqual({ status: 'stopped', reason: 'failed' })
    expect(events.some((event) => event.type === 'messageEnd')).toBe(false)
    expect(events.some((event) => event.type === 'deliverable')).toBe(false)
  })

  it('stops with reason failed when the delivery turn fails', async () => {
    mockState.failDeliver = true
    const { result, events } = run()
    expect(await result).toEqual({ status: 'stopped', reason: 'failed' })
    const conductor = events
      .filter((event) => event.type === 'conductor')
      .map((event) => event.text)
    expect(conductor.some((text) => text.includes('Claude 本轮发言失败'))).toBe(true)
  })

  it('never marks a speaker as replying to their own previous turn', async () => {
    const hostOnly: Agenda = {
      version: 1,
      rounds: [
        {
          id: 'plan',
          title: '澄清与计划',
          instruction: '计划',
          speakers: 'host',
          targets: [],
          deliver: false,
        },
        {
          id: 'deliver',
          title: '收敛与交付',
          instruction: '交付',
          speakers: 'host',
          targets: [],
          deliver: true,
        },
      ],
    }
    const { result, events } = run(hostOnly)
    expect(await result).toEqual({ status: 'done' })
    const starts = events.filter((event) => event.type === 'messageStart')
    expect(starts.length).toBeGreaterThan(0)
    for (const start of starts) {
      expect(start.replyTo).not.toBe('claude')
    }
  })
})
