import type { RoomTemplate, TaskSpec } from '../types'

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

/** The single built-in room: a ready-to-run walkthrough. */
export const roomSeeds: RoomSeed[] = [
  {
    id: 'tutorial',
    title: '使用教程',
    template: 'custom',
    task: {
      title: 'TableX 使用教程',
      goal: '在下方输入你的第一句话开始讨论，看成员如何结合目标讨论并给出交付物。结束后可以追问，或用 @ 点名成员。',
      deliverable: '使用说明',
      constraints: ['想单独聊，用左侧「发起私聊」'],
      budgetTokens: 50_000,
    },
  },
]

/** Demo rooms seeded by earlier builds; removed on upgrade when untouched. */
export const legacyRoomSeeds: Array<{ id: string; title: string }> = [
  { id: 'product-review', title: '产品评审' },
  { id: 'code-review', title: '代码评审' },
  { id: 'reading-club', title: '读书会' },
]
