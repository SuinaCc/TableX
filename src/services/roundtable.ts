import type {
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
import { phases } from '../data/phases'
import {
  roundtableSystemPrompt,
  streamProvider,
  type ProviderConfig,
  type TokenUsage,
} from './providers'

export type RoundtableEvent =
  | { type: 'phase'; phase: Phase; index: number }
  | { type: 'conductor'; text: string }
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
}

export type RoundtableResult = {
  status: 'done' | 'stopped'
  reason?: 'budget' | 'aborted'
}

const FALLBACK_PARTICIPANTS: AgentId[] = ['claude', 'gpt', 'gemini']

const ROUND_TITLES = phases.map((phase) => `${phase.round} · ${phase.title}`)

const ROUND_INSTRUCTIONS = [
  '你是主持人。先用两三句话复述你对任务的理解，再给出 3 条执行计划与分工（谁负责什么）。不要展开具体方案。',
  '独立起草。基于任务和你自己的判断，给出你的方案初稿：定位、MVP 范围、关键取舍、主要风险。你看不到其他成员的草稿。',
  '交叉评审。下面是全组的初稿。挑出最重要的 3 个问题（同意 / 反对 / 遗漏），并给出你的修正意见。直接、具体。',
  '收敛并交付。基于任务、初稿和评审，输出最终交付物。严格使用 Markdown：第一行 `# 标题`；随后一段 `> 摘要`；然后用 `## 章节名` 分节。至少包含「定位」「MVP 范围」「风险清单」三节。只输出交付物，不要客套。',
]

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

function phaseEvent(index: number): RoundtableEvent {
  return {
    type: 'phase',
    phase: phases[index],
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
 * Run the real 4-round roundtable against the configured providers.
 * Calls are sequential to keep a single visible floor and predictable budget.
 */
export async function runRoundtable(
  options: RoundtableOptions,
): Promise<RoundtableResult> {
  const { task, configs, signal, userNotes, emit } = options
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
  const budget = Math.max(2000, Math.floor(task.budgetTokens))
  let usedTokens = 0

  const drafts: Partial<Record<AgentId, string>> = {}
  const reviews: Partial<Record<AgentId, string>> = {}
  let plan = ''
  let lastSpeaker: AgentId | null = null

  const exhausted = (): boolean => usedTokens >= budget * 0.95
  const aborted = (): boolean => signal.aborted

  async function speak(
    agent: AgentId,
    roundIndex: number,
    prompt: string,
    replyTo?: AuthorId,
  ): Promise<{ text: string; usage: TokenUsage } | null> {
    if (aborted() || exhausted()) return null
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
          {
            title: ROUND_TITLES[roundIndex],
            instruction: ROUND_INSTRUCTIONS[roundIndex],
          },
          roster,
        ),
        messages: [{ role: 'user', content: prompt }],
        signal,
        maxTokens: Math.max(
          200,
          Math.min(roundIndex === 3 ? 2000 : 900, budget - usedTokens),
        ),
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
      throw error
    }

    if (aborted()) return null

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
      title: `完成第 ${roundIndex + 1} 轮发言`,
      detail: `${(inputTokens + outputTokens).toLocaleString()} tokens`,
      duration: formatSeconds(
        (typeof performance !== 'undefined' ? performance.now() : Date.now()) -
          startedAt,
      ),
    })

    if (!text.trim()) {
      throw new Error(`${getAgent(agent).name} 没有返回内容。`)
    }
    lastSpeaker = agent
    return { text, usage }
  }

  // Round 1 — clarify and plan.
  emit(phaseEvent(0))
  emit({
    type: 'conductor',
    text: `主持人 ${hostName} 接管：先对齐目标和约束，再开始分工。`,
  })
  const planResult = await speak(
    host,
    0,
    [taskBlock(task), notesBlock(userNotes()), '请开始第 1 轮：澄清与计划。'].join('\n\n'),
  )
  if (!planResult) {
    return {
      status: 'stopped',
      reason: aborted() ? 'aborted' : 'budget',
    }
  }
  plan = planResult.text

  // Round 2 — independent drafts.
  emit(phaseEvent(1))
  emit({
    type: 'conductor',
    text: `进入独立初稿：${participants.length} 位成员依次起草，互不可见，避免互相锚定。`,
  })
  for (const agent of participants) {
    if (aborted()) return { status: 'stopped', reason: 'aborted' }
    if (exhausted()) return { status: 'stopped', reason: 'budget' }
    const result = await speak(
      agent,
      1,
      [
        taskBlock(task),
        `第 1 轮计划：\n${plan}`,
        notesBlock(userNotes()),
        '请开始第 2 轮：独立初稿。',
      ].join('\n\n'),
    )
    if (!result) return { status: 'stopped', reason: aborted() ? 'aborted' : 'budget' }
    drafts[agent] = result.text
  }

  // Round 3 — cross review.
  emit(phaseEvent(2))
  emit({
    type: 'conductor',
    text: '进入交叉评审：每人挑出最重要的三个问题。',
  })
  const draftBlock = participants
    .map(
      (agent) =>
        `【${getAgent(agent).name}】\n${clip(drafts[agent] ?? '', 1400)}`,
    )
    .join('\n\n')
  for (const agent of participants) {
    if (aborted()) return { status: 'stopped', reason: 'aborted' }
    if (exhausted()) return { status: 'stopped', reason: 'budget' }
    const result = await speak(
      agent,
      2,
      [
        taskBlock(task),
        `全组初稿：\n${draftBlock}`,
        notesBlock(userNotes()),
        '请开始第 3 轮：交叉评审。',
      ].join('\n\n'),
      lastSpeaker ?? undefined,
    )
    if (!result) return { status: 'stopped', reason: aborted() ? 'aborted' : 'budget' }
    reviews[agent] = result.text
  }

  const questioner = participants.find((agent) =>
    /不同意|反对|分歧|不成立|风险/.test(reviews[agent] ?? ''),
  )
  if (questioner) {
    const review = reviews[questioner] ?? ''
    const sentence =
      review
        .split(/(?<=[。！？!?])/)
        .map((part) => part.trim())
        .find((part) => /不同意|反对|分歧|不成立|风险/.test(part)) ?? review
    emit({
      type: 'whiteboard',
      item: {
        id: uid(),
        category: '分歧',
        text: clip(sentence, 90),
        author: questioner,
        time: time(),
      },
    })
  }

  // Round 4 — converge and deliver.
  emit(phaseEvent(3))
  emit({
    type: 'conductor',
    text: `进入收敛：主持人 ${hostName} 汇总分歧，输出可导出的交付物。`,
  })
  if (aborted()) return { status: 'stopped', reason: 'aborted' }
  if (exhausted()) return { status: 'stopped', reason: 'budget' }
  const reviewBlock = participants
    .map(
      (agent) =>
        `【${getAgent(agent).name} 的评审】\n${clip(reviews[agent] ?? '', 900)}`,
    )
    .join('\n\n')
  const finalResult = await speak(
    host,
    3,
    [
      taskBlock(task),
      `计划：\n${plan}`,
      `全组初稿：\n${draftBlock}`,
      reviewBlock,
      notesBlock(userNotes()),
      '请开始第 4 轮：收敛并交付最终 Markdown。',
    ].join('\n\n'),
  )
  if (!finalResult) {
    return { status: 'stopped', reason: aborted() ? 'aborted' : 'budget' }
  }

  const deliverable = parseDeliverable(finalResult.text, task)
  const reviewer = participants.find((agent) => agent !== host)
  for (const item of deriveBoardFromDeliverable(deliverable, host, reviewer)) {
    emit({ type: 'whiteboard', item })
  }
  emit({ type: 'deliverable', deliverable })

  return { status: 'done' }
}
