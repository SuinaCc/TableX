import type {
  AgentId,
  Agenda,
  AgendaRound,
  AgendaSpeakers,
  Phase,
  RoomTemplate,
} from '../types'

export const MAX_AGENDA_ROUNDS = 8
export const MIN_AGENDA_ROUNDS = 2

export const SPEAKERS_LABEL: Record<AgendaSpeakers, string> = {
  host: '主持人',
  all: '全体成员',
  selected: '指定成员',
}

const DELIVER_INSTRUCTION =
  '收敛并交付。基于任务、前面各轮的发言和评审，输出最终交付物。严格使用 Markdown：第一行 `# 标题`；随后一段 `> 摘要`；然后用 `## 章节名` 分节。只输出交付物，不要客套。'

function round(
  id: string,
  title: string,
  instruction: string,
  speakers: AgendaSpeakers,
  deliver = false,
): AgendaRound {
  return { id, title, instruction, speakers, targets: [], deliver }
}

/** The four-stage agenda the app historically shipped with. */
export function defaultAgenda(): Agenda {
  return {
    version: 1,
    rounds: [
      round(
        'clarify',
        '澄清与计划',
        '你是主持人。先用两三句话复述你对任务的理解，再给出 3 条执行计划与分工（谁负责什么）。不要展开具体方案。',
        'host',
      ),
      round(
        'draft',
        '独立初稿',
        '独立起草。基于任务和你自己的判断，给出你的方案初稿：定位、MVP 范围、关键取舍、主要风险。你看不到其他成员的草稿。',
        'all',
      ),
      round(
        'review',
        '交叉评审',
        '交叉评审。下面是全组的初稿。挑出最重要的 3 个问题（同意 / 反对 / 遗漏），并给出你的修正意见。直接、具体。',
        'all',
      ),
      round('deliver', '收敛与交付', DELIVER_INSTRUCTION, 'host', true),
    ],
  }
}

/** Template-specific agendas. Each template now drives real discussion. */
export function agendaForTemplate(template: RoomTemplate): Agenda {
  switch (template) {
    case 'code':
      return {
        version: 1,
        rounds: [
          round(
            'scope',
            '需求与边界',
            '你是主持人。澄清要解决的问题、技术约束和验收标准，给出 3 条实施计划与分工。不要写代码。',
            'host',
          ),
          round(
            'design',
            '独立设计',
            '独立给出你的技术方案：核心模块划分、关键数据结构、接口边界与取舍。你看不到其他成员的方案。',
            'all',
          ),
          round(
            'review',
            '代码评审',
            '交叉评审全组方案：挑出最重要的 3 个风险点（并发 / 性能 / 可维护性 / 边界），逐条给出修正建议。直接、具体。',
            'all',
          ),
          round('deliver', '收敛与交付', DELIVER_INSTRUCTION, 'host', true),
        ],
      }
    case 'reading':
      return {
        version: 1,
        rounds: [
          round(
            'frame',
            '明确焦点',
            '你是主持人。明确要读什么、读者是谁、希望产出什么，给出 3 条阅读与提炼计划。',
            'host',
          ),
          round(
            'extract',
            '独立提炼',
            '独立提炼核心观点、关键论据与值得警惕的地方。你看不到其他成员的笔记。',
            'all',
          ),
          round(
            'question',
            '交叉质疑',
            '交叉质疑全组笔记：挑出最重要的 3 处分歧或遗漏，给出你的判断与依据。',
            'all',
          ),
          round('deliver', '收敛与交付', DELIVER_INSTRUCTION, 'host', true),
        ],
      }
    case 'product':
    case 'custom':
    default:
      return defaultAgenda()
  }
}

function safeText(value: unknown, limit: number): string {
  if (typeof value !== 'string') return ''
  return value.replace(/\s+/g, ' ').trim().slice(0, limit)
}

function safeId(value: unknown, index: number): string {
  const id = safeText(value, 48).replace(/[^a-zA-Z0-9_-]/g, '')
  return id || `round-${index + 1}`
}

function safeSpeakers(value: unknown): AgendaSpeakers {
  return value === 'all' || value === 'selected' || value === 'host'
    ? value
    : 'all'
}

function normalizeRound(value: unknown, index: number, members: AgentId[]): AgendaRound {
  const raw = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  const allowed = new Set(members)
  const targets = Array.isArray(raw.targets)
    ? raw.targets
        .filter(
          (id): id is string =>
            typeof id === 'string' && (allowed.size === 0 || allowed.has(id)),
        )
        .slice(0, 50)
    : []
  return {
    id: safeId(raw.id, index),
    title: safeText(raw.title, 40) || `第 ${index + 1} 轮`,
    instruction: safeText(raw.instruction, 2000),
    speakers: safeSpeakers(raw.speakers),
    targets: [...new Set(targets)],
    deliver: raw.deliver === true,
  }
}

/**
 * Validate and clamp an agenda from user input or storage. Guarantees: 2-8
 * rounds, unique ids, and exactly one deliver round (the last one).
 */
export function normalizeAgenda(
  value: unknown,
  members: AgentId[] = [],
): Agenda {
  const raw = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  const list = Array.isArray(raw.rounds) ? raw.rounds : []
  const rounds = list
    .slice(0, MAX_AGENDA_ROUNDS)
    .map((item, index) => normalizeRound(item, index, members))

  while (rounds.length < MIN_AGENDA_ROUNDS) {
    const index = rounds.length
    rounds.push(
      round(
        `round-${index + 1}`,
        `第 ${index + 1} 轮`,
        '请基于任务目标与前面的讨论，给出你的观点与理由。',
        'all',
      ),
    )
  }

  // Keep ids unique.
  const seen = new Set<string>()
  for (let index = 0; index < rounds.length; index += 1) {
    let id = rounds[index].id
    let suffix = 2
    while (seen.has(id)) {
      id = `${rounds[index].id}-${suffix}`
      suffix += 1
    }
    rounds[index].id = id
    seen.add(id)
  }

  // Exactly one deliver round, and it must be the last one.
  for (const item of rounds) item.deliver = false
  rounds[rounds.length - 1].deliver = true
  if (!rounds[rounds.length - 1].instruction.trim()) {
    rounds[rounds.length - 1].instruction = DELIVER_INSTRUCTION
  }
  if (rounds[rounds.length - 1].title === `第 ${rounds.length} 轮`) {
    rounds[rounds.length - 1].title = '收敛与交付'
  }

  return { version: 1, rounds }
}

export function phaseTitle(round: AgendaRound, index: number): Phase {
  return { round: `第 ${index + 1} 轮`, title: round.title }
}
