import { create } from 'zustand'
import {
  buildDecision,
  openDisagreement,
  recordPosition,
  resolveDisagreement,
  type DecisionInput,
  type PositionDraft,
} from '../services/meeting/discussion'
import type { Disagreement, DiscussionPosition, MeetingDecision } from '../services/meeting/types'
import {
  applyTaskEvent,
  createTask,
  selectReadyTasks,
  type TaskDraft,
} from '../services/agent/taskMachine'
import type { AgentTask, TaskEvent } from '../services/agent/types'
import {
  addFinding,
  createReview,
  gateReviews,
  setVerdict,
} from '../services/review/review'
import type { Finding, ReviewRecord, ReviewVerdict } from '../services/review/types'
import { createMemoryStore } from '../services/memory/memoryStore'
import type { MemoryDraft, MemoryEntry, MemoryQuery, MemoryScope } from '../services/memory/types'
import { createToolRegistry } from '../services/tool/registry'
import type { ToolDefinition, ToolHandler } from '../services/tool/types'
import { createSkillRegistry } from '../services/skill/registry'
import type { SkillDefinition } from '../services/skill/types'

export interface RuntimeState {
  positions: DiscussionPosition[]
  disagreements: Disagreement[]
  decisions: MeetingDecision[]
  tasks: AgentTask[]
  reviews: ReviewRecord[]
  memory: MemoryEntry[]
  toolDefinitions: ToolDefinition[]
  skillDefinitions: SkillDefinition[]

  recordPosition: (draft: PositionDraft) => void
  openDisagreement: (topic: string, positionIds: string[]) => void
  resolveDisagreement: (id: string, resolution: string) => void
  buildDecision: (input: Omit<DecisionInput, 'validPositionIds'>) => void

  createTask: (draft: TaskDraft) => AgentTask
  applyTaskEvent: (id: string, event: TaskEvent) => boolean
  readyTasks: () => AgentTask[]

  addReview: (targetTaskId: string, reviewerAgentId: string) => string
  addReviewFinding: (reviewId: string, finding: Omit<Finding, 'id'>) => void
  setReviewVerdict: (reviewId: string, verdict: ReviewVerdict) => void
  deliveryAllowed: () => boolean

  remember: (scope: MemoryScope, key: string, draft: MemoryDraft) => MemoryEntry
  forget: (id: string) => void
  recall: (query: MemoryQuery) => MemoryEntry[]

  registerTool: (definition: ToolDefinition, handler: ToolHandler) => boolean
  registerSkill: (skill: SkillDefinition) => boolean
  toggleSkill: (id: string, enabled: boolean) => boolean

  resetRuntime: () => void
}

function initInternals() {
  return {
    tools: createToolRegistry(),
    skills: createSkillRegistry(),
    memoryStore: createMemoryStore(),
  }
}

let internals = initInternals()

export const useRuntimeStore = create<RuntimeState>((set, get) => ({
  positions: [],
  disagreements: [],
  decisions: [],
  tasks: [],
  reviews: [],
  memory: [],
  toolDefinitions: [],
  skillDefinitions: [],

  recordPosition: (draft) => {
    set((state) => ({ positions: recordPosition(state.positions, draft) }))
  },

  openDisagreement: (topic, positionIds) => {
    set((state) => ({
      disagreements: openDisagreement(state.disagreements, topic, positionIds),
    }))
  },

  resolveDisagreement: (id, resolution) => {
    set((state) => ({
      disagreements: resolveDisagreement(state.disagreements, id, resolution),
    }))
  },

  buildDecision: (input) => {
    const validPositionIds = new Set(get().positions.map((position) => position.id))
    const decision = buildDecision({ ...input, validPositionIds })
    set((state) => ({ decisions: [...state.decisions, decision] }))
  },

  createTask: (draft) => {
    const task = createTask(draft)
    set((state) => ({ tasks: [...state.tasks, task] }))
    return task
  },

  applyTaskEvent: (id, event) => {
    const task = get().tasks.find((item) => item.id === id)
    if (!task) return false
    const result = applyTaskEvent(task, event)
    if (!result.ok) return false
    set((state) => ({
      tasks: state.tasks.map((item) => (item.id === id ? result.task : item)),
    }))
    return true
  },

  readyTasks: () => selectReadyTasks(get().tasks),

  addReview: (targetTaskId, reviewerAgentId) => {
    const review = createReview(targetTaskId, reviewerAgentId)
    set((state) => ({ reviews: [...state.reviews, review] }))
    return review.id
  },

  addReviewFinding: (reviewId, finding) => {
    set((state) => ({
      reviews: state.reviews.map((review) =>
        review.id === reviewId ? addFinding(review, finding) : review,
      ),
    }))
  },

  setReviewVerdict: (reviewId, verdict) => {
    set((state) => ({
      reviews: state.reviews.map((review) =>
        review.id === reviewId ? setVerdict(review, verdict) : review,
      ),
    }))
  },

  deliveryAllowed: () => gateReviews(get().reviews),

  remember: (scope, key, draft) => {
    const entry = internals.memoryStore.upsert(scope, key, draft)
    set({ memory: internals.memoryStore.list() })
    return entry
  },

  forget: (id) => {
    internals.memoryStore.remove(id)
    set({ memory: internals.memoryStore.list() })
  },

  recall: (query) => internals.memoryStore.query(query),

  registerTool: (definition, handler) => {
    const ok = internals.tools.register(definition, handler)
    if (ok) set({ toolDefinitions: internals.tools.list() })
    return ok
  },

  registerSkill: (skill) => {
    const ok = internals.skills.register(skill)
    if (ok) set({ skillDefinitions: internals.skills.list() })
    return ok
  },

  toggleSkill: (id, enabled) => {
    const ok = internals.skills.setEnabled(id, enabled)
    if (ok) set({ skillDefinitions: internals.skills.list() })
    return ok
  },

  resetRuntime: () => {
    internals = initInternals()
    set({
      positions: [],
      disagreements: [],
      decisions: [],
      tasks: [],
      reviews: [],
      memory: [],
      toolDefinitions: [],
      skillDefinitions: [],
    })
  },
}))
