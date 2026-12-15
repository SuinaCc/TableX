import { describe, expect, it } from 'vitest'
import {
  createBrowserAdapter,
  createMemoryAdapter,
  parsePersonaPayload,
  seedDefaultPayload,
  serializePersonaPayload,
} from './personaStorage'

describe('persona storage seam', () => {
  it('round-trips the default seed through serialize and parse', () => {
    const seed = seedDefaultPayload(1700000000000)
    const parsed = parsePersonaPayload(JSON.parse(serializePersonaPayload(seed)), 1700000000000)

    expect(parsed.personas).toHaveLength(3)
    expect(parsed.bindings).toHaveLength(3)
    expect(parsed.bindings.map((binding) => binding.modelId)).toEqual(
      parsed.bindings.map((binding) => binding.id),
    )
  })

  it('drops invalid personas and bindings instead of throwing', () => {
    const raw = {
      personas: [
        { id: 'bad id!', name: '无效' },
        { id: 'persona-ok', name: '有效', background: '背景' },
        null,
      ],
      bindings: [
        { id: 'b1', personaId: 'missing', modelId: '', role: 'member', enabled: true },
        { id: 'b2', personaId: 'persona-ok', modelId: 'm2', role: 'host', enabled: false },
      ],
    }

    const parsed = parsePersonaPayload(raw, 1)
    expect(parsed.personas).toHaveLength(1)
    expect(parsed.bindings).toHaveLength(1)
    expect(parsed.bindings[0].enabled).toBe(false)
  })

  it('returns an empty payload for non-object input', () => {
    expect(parsePersonaPayload(null)).toEqual({ personas: [], bindings: [] })
    expect(parsePersonaPayload('nope')).toEqual({ personas: [], bindings: [] })
  })

  it('memory adapter stores and removes entries', () => {
    const adapter = createMemoryAdapter()
    adapter.write('key', 'value')
    expect(adapter.read('key')).toBe('value')
    adapter.remove('key')
    expect(adapter.read('key')).toBeNull()
  })

  it('browser adapter is unavailable in the node test runtime', () => {
    expect(createBrowserAdapter()).toBeNull()
  })
})
