import type { WhiteboardCategory } from '../types'

export const categoryClass: Record<WhiteboardCategory, string> = {
  目标: 'wb-target',
  约束: 'wb-constraint',
  决策: 'wb-decision',
  分歧: 'wb-disagreement',
  待办: 'wb-todo',
}
