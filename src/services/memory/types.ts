/**
 * Phase 7: layered long-term memory model.
 *
 * Memory is scoped (session / member / project) so projects stay isolated.
 * Entries are user-visible and removable; TTL expiry applies only to entries
 * given a lifetime. No chat history is injected into prompts by this layer.
 */

export type MemoryScope = 'session' | 'member' | 'project'

export interface MemoryEntry {
  id: string
  scope: MemoryScope
  key: string
  content: string
  tags: string[]
  createdAt: number
  updatedAt: number
  expiresAt?: number
}

export interface MemoryDraft {
  content: string
  tags?: string[]
  ttlMs?: number
}

export interface MemoryQuery {
  scope?: MemoryScope
  tag?: string
}
