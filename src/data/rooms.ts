import type { RoomSummary, RoomTemplate, TaskSpec } from '../types'

export type RoomSeed = {
  id: string
  title: string
  template: RoomTemplate
  task: TaskSpec
}

/** Task shell for rooms that have no saved task yet. */
export function blankTask(title = '未命名圆桌'): TaskSpec {
  return {
    title,
    goal: '',
    deliverable: 'Markdown 交付物',
    constraints: [],
    budgetTokens: 50_000,
  }
}

export const roomSeeds: RoomSeed[] = [
  {
    id: 'product-review',
    title: '产品评审',
    template: 'product',
    task: {
      title: '产品方案 · 首轮',
      goal: '评审当前产品方案：明确目标用户、范围与关键风险。',
      deliverable: '评审结论与修改清单',
      constraints: [],
      budgetTokens: 50_000,
    },
  },
  {
    id: 'code-review',
    title: '代码评审',
    template: 'code',
    task: {
      title: '代码评审 · 首轮',
      goal: '评审当前项目的架构与关键改动，找出高风险问题，给出可执行的修改建议。',
      deliverable: '按优先级排序的评审意见与修改清单',
      constraints: ['聚焦正确性与可维护性', '每条建议给出理由'],
      budgetTokens: 50_000,
    },
  },
  {
    id: 'reading-club',
    title: '读书会',
    template: 'reading',
    task: {
      title: '阅读讨论 · 本期',
      goal: '围绕本期读物梳理核心观点，并讨论可落地的行动。',
      deliverable: '核心观点、分歧与行动清单',
      constraints: ['每次聚焦一个主题', '结论要能落到实际工作'],
      budgetTokens: 50_000,
    },
  },
]

export const privateChats: RoomSummary[] = [
  {
    id: 'private-claude',
    kind: 'private',
    title: 'Claude',
    subtitle: '尚未开始对话',
    time: '',
    agentId: 'claude',
  },
  {
    id: 'private-gpt',
    kind: 'private',
    title: 'GPT',
    subtitle: '尚未开始对话',
    time: '',
    agentId: 'gpt',
  },
  {
    id: 'private-gemini',
    kind: 'private',
    title: 'Gemini',
    subtitle: '尚未开始对话',
    time: '',
    agentId: 'gemini',
  },
]
