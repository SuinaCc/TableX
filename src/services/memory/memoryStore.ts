import type { MemoryDraft, MemoryEntry, MemoryQuery, MemoryScope } from './types'

function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function cleanTags(tags: string[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const raw of tags) {
    const tag = raw.trim()
    if (tag && !seen.has(tag)) {
      seen.add(tag)
      result.push(tag)
    }
  }
  return result
}

export interface MemoryStore {
  upsert: (scope: MemoryScope, key: string, draft: MemoryDraft, now?: number) => MemoryEntry
  remove: (id: string) => void
  query: (query: MemoryQuery, now?: number) => MemoryEntry[]
  list: () => MemoryEntry[]
}

export function createMemoryStore(): MemoryStore {
  let entries: MemoryEntry[] = []

  return {
    upsert(scope, key, draft, now = Date.now()) {
      const cleanedKey = key.trim()
      const content = draft.content.trim()
      const existing = entries.find((entry) => entry.scope === scope && entry.key === cleanedKey)

      if (existing) {
        const updated: MemoryEntry = {
          ...existing,
          content,
          tags: cleanTags(draft.tags ?? existing.tags),
          updatedAt: now,
          expiresAt: draft.ttlMs ? now + draft.ttlMs : existing.expiresAt,
        }
        entries = entries.map((entry) => (entry.id === existing.id ? updated : entry))
        return updated
      }

      const created: MemoryEntry = {
        id: uid(),
        scope,
        key: cleanedKey,
        content,
        tags: cleanTags(draft.tags ?? []),
        createdAt: now,
        updatedAt: now,
        ...(draft.ttlMs ? { expiresAt: now + draft.ttlMs } : {}),
      }
      entries = [...entries, created]
      return created
    },

    remove(id) {
      entries = entries.filter((entry) => entry.id !== id)
    },

    query(query, now = Date.now()) {
      return entries.filter((entry) => {
        if (entry.expiresAt !== undefined && entry.expiresAt <= now) return false
        if (query.scope && entry.scope !== query.scope) return false
        if (query.tag && !entry.tags.includes(query.tag)) return false
        return true
      })
    },

    list() {
      return entries
    },
  }
}
