import { create } from 'zustand'
import {
  loadUsageSummary,
  recordUsage,
  type UsageRecord,
  type UsageSummary,
} from '../services/usage'

type UsageState = {
  summary: UsageSummary
  hydrated: boolean
  refresh: () => Promise<void>
  record: (input: Omit<UsageRecord, 'createdAt'>) => Promise<void>
}

const emptySummary = (): UsageSummary => ({ month: [], today: [] })
let refreshPromise: Promise<void> | null = null
let refreshQueued = false

export const useUsageStore = create<UsageState>((set, get) => ({
  summary: emptySummary(),
  hydrated: false,

  refresh: async () => {
    if (refreshPromise) {
      refreshQueued = true
      return refreshPromise
    }
    refreshPromise = (async () => {
      try {
        do {
          refreshQueued = false
          try {
            const summary = await loadUsageSummary()
            set({ summary, hydrated: true })
          } catch {
            set({ hydrated: true })
          }
        } while (refreshQueued)
      } finally {
        refreshPromise = null
      }
    })()
    return refreshPromise
  },

  record: async (input) => {
    try {
      await recordUsage(input)
    } catch {
      // A failed ledger write must not interrupt the conversation.
      return
    }
    await get().refresh()
  },
}))
