import { describe, expect, it } from 'vitest'
import { createMemoryStore } from './memoryStore'

describe('memory store', () => {
  it('updates the same scope+key entry instead of duplicating it', () => {
    const store = createMemoryStore()
    store.upsert('project', 'stack', { content: 'React + Tauri', tags: ['frontend'] }, 1000)
    store.upsert('project', 'stack', { content: 'React + Tauri + SQLite', tags: ['frontend', 'db'] }, 2000)

    expect(store.list()).toHaveLength(1)
    expect(store.list()[0].content).toBe('React + Tauri + SQLite')
    expect(store.list()[0].updatedAt).toBe(2000)
  })

  it('keeps the same key separate across scopes', () => {
    const store = createMemoryStore()
    store.upsert('member', 'style', { content: '简洁' })
    store.upsert('project', 'style', { content: '克制配色' })
    expect(store.list()).toHaveLength(2)
  })

  it('filters by scope and tag', () => {
    const store = createMemoryStore()
    store.upsert('project', 'decision-1', { content: '本地优先', tags: ['decision'] })
    store.upsert('session', 'note-1', { content: '临时备忘', tags: ['scratch'] })

    expect(store.query({ scope: 'project' })).toHaveLength(1)
    expect(store.query({ tag: 'scratch' })).toHaveLength(1)
    expect(store.query({ tag: 'missing' })).toHaveLength(0)
  })

  it('excludes expired entries', () => {
    const store = createMemoryStore()
    store.upsert('session', 'ephemeral', { content: '短期', ttlMs: 500 }, 1000)
    store.upsert('project', 'stable', { content: '长期' }, 1000)

    expect(store.query({}, 1499)).toHaveLength(2)
    expect(store.query({}, 1500)).toHaveLength(1)
  })
})
