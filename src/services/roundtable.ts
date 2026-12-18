import type {
  Agenda,
  AgendaRound,
  AgentActivityKind,
  AgentId,
  AuthorId,
  ChatMessage,
  Deliverable,
  Phase,
  TaskSpec,
  WhiteboardItem,
} from '../types'
import { getAgent } from '../data/cast'
import { defaultAgenda, phaseTitle } from '../data/agenda'
import { friendlyError } from '../utils/errorText'
import {
  roundtableSystemPrompt,
  streamProvider,
  type ProviderConfig,
  type TokenUsage,
} from './providers'

export type RoundtableEvent =
  | { type: 'phase'; phase: Phase; index: number }
  | { type: 'conductor'; text: string; tone?: 'error' }
  | { type: 'typing'; agents: AgentId[]; replyTo?: AuthorId }
  | {
      type: 'messageStart'
      id: string
      agent: AgentId
      replyTo?: AuthorId
    }
  | { type: 'delta'; id: string; text: string }
  | { type: 'replace'; id: string; text: string }
  | {
      type: 'messageFail'
      id: string
      agent: AgentId
      error: string
    }
  | {
      type: 'messageEnd'
      id: string
      agent: AgentId
      text: string
      model: string
      inputTokens: number
      outputTokens: number
    }
  | {
      type: 'activity'
      agent: AgentId
      kind: AgentActivityKind
      title: string
      detail?: string
      duration?: string
      to?: AgentId
    }
  | { type: 'whiteboard'; item: WhiteboardItem }
  | { type: 'budget'; used: number }
  | { type: 'deliverable'; deliverable: Deliverable }

export type RoundtableOptions = {
  task: TaskSpec
  configs: Record<AgentId, ProviderConfig>
  signal: AbortSignal
  userNotes: () => string[]
  emit: (event: RoundtableEvent) => void
  /** Members taking part, in speaking order. */
  participants?: AgentId[]
  /** Member who opens and closes the discussion. */
  host?: AgentId
  /** Editable agenda driving the rounds. Defaults to the classic four rounds. */
  agenda?: Agenda
}

export type RoundtableResult = {
  status: 'done' | 'stopped'
  /** `failed` means at least one required turn failed and no deliverable was produced. */
  reason?: 'budget' | 'aborted' | 'failed'
}

const FALLBACK_PARTICIPANTS: AgentId[] = ['claude', 'gpt', 'gemini']

function uid(): string {
  const cryptoObject = globalThis.crypto
  if (cryptoObject && typeof cryptoObject.randomUUID === 'function') {
    return cryptoObject.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function time(): string {
  return new Date().toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

function clip(text: string, limit: number): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > limit ? `${flat.slice(0, limit)}…` : flat
}

function estimateTokens(text: string): number {
  return Math.ceil(text.length / 2)
}

function taskBlock(task: TaskSpec): string {
  return [
    `任务标题：${task.title}`,
    `目标：${task.goal}`,
    `期望交付物：${task.deliverable}`,
    '约束：',
    ...task.constraints.map((constraint) => `- ${constraint}`),
  ].join('\n')
}

function notesBlock(notes: string[]): string {
  if (notes.length === 0) return ''
  return ['用户插话（需要纳入考虑）：', ...notes.map((note) => `- ${clip(note, 160)}`)].join(
    '\n',
  )
}

function phaseEvent(round: AgendaRound, index: number): RoundtableEvent {
  return {
    type: 'phase',
    phase: phaseTitle(round, index),
    index,
  }
}

function formatSeconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`
}

/** Parse the final Markdown deliverable into the structured card model. */
export function parseDeliverable(markdown: string, task: TaskSpec): Deliverable {
  const raw = markdown
    .replace(/^```(?:markdown|md)?\s*/i, '')
    .replace(/```\s*$/, '')
    .trim()

  const lines = raw.split(/\r?\n/)
  let title = ''
  let summary = ''
  const sections: { heading: string; body: string }[] = []
  let current: { heading: string; body: string[] } | null = null
  const summaryLines: string[] = []

  for (const line of lines) {
    const heading = /^##\s+(.+?)\s*$/.exec(line)
    if (heading) {
      if (current) {
        sections.push({ heading: current.heading, body: current.body.join('\n').trim() })
      }
      current = { heading: heading[1], body: [] }
      continue
    }
    const h1 = /^#\s+(.+?)\s*$/.exec(line)
    if (h1 && !title) {
      title = h1[1]
      continue
    }
    const quote = /^>\s?(.*)$/.exec(line)
    if (quote && !current) {
      summaryLines.push(quote[1])
      continue
    }
    if (current) current.body.push(line)
  }
  if (current) {
    sections.push({ heading: current.heading, body: current.body.join('\n').trim() })
  }

  summary = summaryLines.join(' ').trim()
  if (!summary) {
    const firstBlock = raw
      .split(/\n\s*\n/)
      .map((block) => block.trim())
      .find((block) => block && !block.startsWith('#') && !block.startsWith('>'))
    summary = firstBlock ? clip(firstBlock, 160) : task.goal
  }
  if (sections.length === 0) {
    const body = raw
      .replace(/^#.*$/gm, '')
      .replace(/^>.*$/gm, '')
      .trim()
    sections.push({ heading: '方案', body: body || task.goal })
  }

  const safeTitle = (title || task.title).replace(/[\\/:*?"<>|]/g, '-').trim()
  return {
    title: title || task.title,
    summary,
    sections,
    filename: `${(safeTitle || 'TableX-交付物').slice(0, 60)}.md`,
  }
}

function deriveBoardFromDeliverable(
  deliverable: Deliverable,
  host: AgentId,
  reviewer?: AgentId,
): WhiteboardItem[] {
  const items: WhiteboardItem[] = [
    {
      id: uid(),
      category: '决策',
      text: clip(deliverable.summary, 90),
      author: host,
      time: time(),
    },
  ]
  const riskSection = deliverable.sections.find((section) =>
    /风险|待办|下一步|行动/.test(section.heading),
  )
  if (riskSection) {
    const first = riskSection.body
      .split(/\r?\n/)
      .map((line) => line.replace(/^[-*]\s+|^\d+\.\s+/, '').replace(/\*\*/g, '').trim())
      .find(Boolean)
    if (first) {
      items.push({
        id: uid(),
        category: '待办',
        text: clip(first, 90),
        author: reviewer ?? host,
        time: time(),
      })
    }
  }
  return items
}

function authorLabel(author: AuthorId | undefined): string {
  if (author === 'you') return '用户'
  if (!author) return '成员'
  return getAgent(author).name
}

/** System prompt for a post-delivery follow-up question. */
export function followUpSystemPrompt(agent: AgentId): string {
  return roundtableSystemPrompt(agent, {
    title: '追问 · 运行结束',
    instruction:
      '圆桌本次运行已经结束（交付、停止或出错）。用户现在提出补充问题，请基于任务、已有结论和最近讨论直接回答；不要重写整个方案，也不要重复已说过的内容。',
  })
}

/** Build the single-turn prompt used to answer a follow-up in the room. */
export function followUpPrompt(options: {
  task: TaskSpec
  deliverable: Deliverable | null
  messages: ChatMessage[]
  question: string
}): string {
  const parts = [taskBlock(options.task)]

  if (options.deliverable) {
    const deliverable = options.deliverable
    parts.push(
      [
        '已交付物：',
        `# ${deliverable.title}`,
        `> ${deliverable.summary}`,
        ...deliverable.sections.map(
          (section) => `## ${section.heading}\n${clip(section.body, 700)}`,
        ),
      ].join('\n'),
    )
  }

  const spoken = options.messages.filter(
    (message) => message.kind === 'message' && message.text,
  )
  // The question itself is appended below; drop it from the discussion block.
  const last = spoken[spoken.length - 1]
  const recent = (
    last?.author === 'you' && last.text?.trim() === options.question.trim()
      ? spoken.slice(0, -1)
      : spoken
  ).slice(-10)
  if (recent.length > 0) {
    parts.push(
      [
        '最近讨论：',
        ...recent.map(
          (message) =>
            `${authorLabel(message.author)}：${clip(message.text ?? '', 300)}`,
        ),
      ].join('\n'),
    )
  }

  parts.push(`用户追问：\n${options.question}`)
  parts.push('请直接回答这条追问。')
  return parts.join('\n\n')
}

/**
 * Run the roundtable against the configured providers, driven by an editable
 * agenda. Calls are sequential to keep a single visible floor and a
 * predictable budget.
 */
export async function runRoundtable(
  options: RoundtableOptions,
): Promise<RoundtableResult> {
  const { task, configs, signal, userNotes, emit } = options
  const rounds = (options.agenda ?? defaultAgenda()).rounds
  const participants =
    options.participants && options.participants.length > 0
      ? options.participants
      : FALLBACK_PARTICIPANTS
  const host =
    options.host && participants.includes(options.host)
      ? options.host
      : participants[0]
  const roster = participants.map((id) => getAgent(id).name)
  const hostName = getAgent(host).name
  // Reserve part of the budget for the delivery round. Without this, burning
  // 95% during discussion skips the deliverable entirely — the worst outcome,
  // since producing a deliverable is the whole point of the run.
  const DELIVERY_RESERVE_RATIO = 0.2
  const MIN_DELIVERY_TOKENS = 900
  const budget = Math.max(2000, Math.floor(task.budgetTokens))
  const deliveryReserve = Math.max(
    MIN_DELIVERY_TOKENS,
    Math.floor(budget * DELIVERY_RESERVE_RATIO),
  )
  const discussionLimit = budget - deliveryReserve
  let usedTokens = 0

  // Accumulated transcript of completed rounds. Members within a round share
  // the same context (previous rounds only), so independent drafts stay blind
  // to each other while reviews and delivery see everything before them.
  const history: string[] = []
  let deliverText = ''
  let capturedDisagreement = false
  let lastSpeaker: AgentId | null = null

  const exhausted = (): boolean => usedTokens >= discussionLimit * 0.95
  const aborted = (): boolean => signal.aborted

  async function speak(
    agent: AgentId,
    round: AgendaRound,
    prompt: string,
    replyTo?: AuthorId,
  ): Promise<{ text: string; usage: TokenUsage } | null> {
    // The delivery round is exempt from the exhaustion gate: it must always
    // run, otherwise the user pays for discussion but gets no result.
    if (aborted() || (!round.deliver && exhausted())) return null
    const config = configs[agent]
    const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now()
    const id = uid()

    emit({ type: 'typing', agents: [agent], replyTo })
    emit({ type: 'messageStart', id, agent, replyTo })

    let text = ''
    const usage: TokenUsage = {}
    const parseUsage = (u: TokenUsage): void => {
      if (typeof u.inputTokens === 'number') usage.inputTokens = u.inputTokens
      if (typeof u.outputTokens === 'number') usage.outputTokens = u.outputTokens
    }

    try {
      await streamProvider(agent, {
        config,
        system: roundtableSystemPrompt(
          agent,
          { title: round.title, instruction: round.instruction },
          roster,
        ),
        messages: [{ role: 'user', content: prompt }],
        signal,
        maxTokens: round.deliver
          ? 2000
          : Math.max(200, Math.min(900, budget - usedTokens)),
        handlers: {
          onDelta: (delta) => {
            text += delta
            emit({ type: 'delta', id, text: delta })
          },
          onReplace: (full) => {
            text = full
            emit({ type: 'replace', id, text: full })
          },
          onUsage: parseUsage,
        },
      })
    } catch (error) {
      if (aborted()) return null
      const message =
        error instanceof Error && error.message ? error.message : String(error)
      // Let the store drop the empty placeholder bubble and clear typing
      // before the round loop records the failure note.
      emit({ type: 'messageFail', id, agent, error: message })
      throw error
    }

    if (aborted()) return null

    if (!text.trim()) {
      const message = `${getAgent(agent).name} 没有返回内容。`
      emit({ type: 'messageFail', id, agent, error: message })
      throw new Error(message)
    }

    const inputTokens =
      usage.inputTokens ?? estimateTokens(prompt)
    const outputTokens = usage.outputTokens ?? estimateTokens(text)
    usedTokens += inputTokens + outputTokens
    emit({ type: 'budget', used: usedTokens })
    emit({
      type: 'messageEnd',
      id,
      agent,
      text,
      model: config.model,
      inputTokens,
      outputTokens,
    })
    emit({
      type: 'activity',
      agent,
      kind: 'write',
      title: `完成「${round.title}」发言`,
      detail: `${(inputTokens + outputTokens).toLocaleString()} tokens`,
      duration: formatSeconds(
        (typeof performance !== 'undefined' ? performance.now() : Date.now()) -
          startedAt,
      ),
    })

    lastSpeaker = agent
    return { text, usage }
  }

  const allowed = new Set(participants)

  for (let roundIndex = 0; roundIndex < rounds.length; roundIndex += 1) {
    const round = rounds[roundIndex]
    if (aborted()) return { status: 'stopped', reason: 'aborted' }

    emit(phaseEvent(round, roundIndex))

    // Resolve who speaks in this round from the agenda.
    let speakers: AgentId[]
    if (round.deliver || round.speakers === 'host') {
      speakers = [host]
    } else if (round.speakers === 'selected') {
      speakers = round.targets.filter((id) => allowed.has(id))
      if (speakers.length === 0) speakers = [host]
    } else {
      speakers = participants
    }

    emit({
      type: 'conductor',
      text: round.deliver
        ? `进入收敛：主持人 ${hostName} 汇总讨论，输出可导出的交付物。`
        : `进入「${round.title}」：${speakers.length} 位成员依次发言。`,
    })

    // Members in the same round share only the context from earlier rounds.
    const sharedBlock = history.length ? `前面的讨论：\n${history.join('\n\n')}` : ''
    const basePrompt = [
      taskBlock(task),
      notesBlock(userNotes()),
      sharedBlock,
    ]
      .filter(Boolean)
      .join('\n\n')
    const roundStatements: { agent: AgentId; text: string }[] = []
    let roundFailures = 0

    for (const agent of speakers) {
      if (aborted()) return { status: 'stopped', reason: 'aborted' }
      let result: { text: string; usage: TokenUsage } | null = null
      try {
        result = await speak(
          agent,
          round,
          `${basePrompt}\n\n请开始本轮（${round.title}）。`,
          // Never quote the speaker's own previous turn as the message they reply to.
          lastSpeaker && lastSpeaker !== agent ? lastSpeaker : undefined,
        )
      } catch (error) {
        if (aborted()) return { status: 'stopped', reason: 'aborted' }
        // One member's failure (e.g. a web-chat window losing its reply) must
        // not abort the whole meeting: note it in the transcript and let the
        // other members finish, so the deliverable can still be produced.
        roundFailures += 1
        const message = friendlyError(error)
        emit({
          type: 'conductor',
          text: `${getAgent(agent).name} 本轮发言失败：${message}`,
          tone: 'error',
        })
        continue
      }
      if (!result) {
        return {
          status: 'stopped',
          reason: aborted() ? 'aborted' : 'budget',
        }
      }
      roundStatements.push({ agent, text: result.text })
      if (round.deliver) deliverText = result.text
    }

    if (roundStatements.length === 0) {
      // Nothing was produced in this round. If every speaker failed (or the
      // delivery round failed), continuing would only repeat the failures.
      if (roundFailures > 0 || round.deliver) {
        return { status: 'stopped', reason: 'failed' }
      }
      continue
    }

    // Feed this round forward. Within a round no member sees a peer's draft —
    // the block is assembled only after everyone has spoken.
    history.push(
      `【${round.title}】\n${roundStatements
        .map((s) => `【${getAgent(s.agent).name}】\n${clip(s.text, 1400)}`)
        .join('\n\n')}`,
    )

    // Capture one dissent/risk line for the whiteboard (first occurrence).
    if (!capturedDisagreement) {
      const dissenter = roundStatements.find((s) =>
        /不同意|反对|分歧|不成立|风险/.test(s.text),
      )
      if (dissenter) {
        const sentence =
          dissenter.text
            .split(/(?<=[。！？!?])/)
            .map((part) => part.trim())
            .find((part) => /不同意|反对|分歧|不成立|风险/.test(part)) ??
          dissenter.text
        emit({
          type: 'whiteboard',
          item: {
            id: uid(),
            category: '分歧',
            text: clip(sentence, 90),
            author: dissenter.agent,
            time: time(),
          },
        })
        capturedDisagreement = true
      }
    }
  }

  if (aborted()) return { status: 'stopped', reason: 'aborted' }
  if (!deliverText.trim()) {
    return { status: 'stopped', reason: 'failed' }
  }

  const deliverable = parseDeliverable(deliverText, task)
  const reviewer = participants.find((agent) => agent !== host)
  for (const item of deriveBoardFromDeliverable(deliverable, host, reviewer)) {
    emit({ type: 'whiteboard', item })
  }
  emit({ type: 'deliverable', deliverable })

  return { status: 'done' }
}
