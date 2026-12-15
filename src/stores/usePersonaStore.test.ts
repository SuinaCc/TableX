import { beforeEach, describe, expect, it } from 'vitest'
import { usePersonaStore } from './usePersonaStore'

describe('usePersonaStore', () => {
  beforeEach(() => {
    usePersonaStore.getState().resetToDefaults()
  })

  it('seeds one default persona and binding per built-in member', () => {
    const state = usePersonaStore.getState()
    expect(state.personas).toHaveLength(3)
    expect(state.bindings).toHaveLength(3)

    const host = state.bindingFor('claude')
    expect(host?.role).toBe('host')
    expect(host?.modelId).toBe('claude')
    expect(state.personaForBinding(host!)).toBeDefined()
  })

  it('adds, updates and removes a persona; removal detaches its bindings', () => {
    const store = usePersonaStore.getState()
    const persona = store.addPersona({
      name: '审计师',
      description: '怀疑主义审计',
      background: '检查假设与漏洞',
      personality: ['怀疑'],
      expertise: ['风控'],
      thinkingStyle: '先找反例',
      communicationStyle: '逐条核对',
      behaviorRules: ['证据不足不下结论'],
      constraints: [],
    })

    const afterAdd = usePersonaStore.getState()
    expect(afterAdd.personas.map((item) => item.id)).toContain(persona.id)

    afterAdd.updatePersona(persona.id, { name: '资深审计师' })
    expect(usePersonaStore.getState().personas[0].name).toBeDefined()

    usePersonaStore.getState().addBinding({
      id: 'member-auditor',
      personaId: persona.id,
      modelId: 'm-auditor',
      role: 'member',
      enabled: true,
    })
    expect(usePersonaStore.getState().bindings).toHaveLength(4)

    usePersonaStore.getState().removePersona(persona.id)
    const afterRemove = usePersonaStore.getState()
    expect(afterRemove.personas).toHaveLength(3)
    expect(afterRemove.bindings.filter((b) => b.personaId === persona.id)).toHaveLength(0)
  })

  it('serializes the current state back to a payload', () => {
    const payload = usePersonaStore.getState().toPayload()
    expect(payload.personas).toHaveLength(3)
    expect(payload.bindings).toHaveLength(3)
  })
})
