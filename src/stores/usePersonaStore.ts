import { create } from 'zustand'
import type { AgentMember, Persona, PersonaStorePayload } from '../services/persona/types'
import { seedDefaultPayload } from '../services/persona/personaStorage'

function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export type PersonaDraft = Omit<
  Persona,
  'id' | 'version' | 'createdAt' | 'updatedAt'
>

type PersonaState = {
  personas: Persona[]
  bindings: AgentMember[]
  init: (payload: PersonaStorePayload) => void
  resetToDefaults: () => void
  addPersona: (draft: PersonaDraft) => Persona
  updatePersona: (id: string, patch: Partial<PersonaDraft>) => void
  removePersona: (id: string) => void
  addBinding: (binding: AgentMember) => void
  updateBinding: (id: string, patch: Partial<Omit<AgentMember, 'id'>>) => void
  removeBinding: (id: string) => void
  bindingFor: (memberId: string) => AgentMember | undefined
  personaForBinding: (binding: AgentMember) => Persona | undefined
  toPayload: () => PersonaStorePayload
}

const initial = seedDefaultPayload()

export const usePersonaStore = create<PersonaState>((set, get) => ({
  personas: initial.personas,
  bindings: initial.bindings,

  init: (payload) => {
    set({ personas: payload.personas, bindings: payload.bindings })
  },

  resetToDefaults: () => {
    const defaults = seedDefaultPayload()
    set({ personas: defaults.personas, bindings: defaults.bindings })
  },

  addPersona: (draft) => {
    const now = Date.now()
    const persona: Persona = {
      ...draft,
      id: uid(),
      version: 1,
      createdAt: now,
      updatedAt: now,
    }
    set((state) => ({ personas: [...state.personas, persona] }))
    return persona
  },

  updatePersona: (id, patch) => {
    set((state) => ({
      personas: state.personas.map((persona) =>
        persona.id === id
          ? { ...persona, ...patch, updatedAt: Date.now() }
          : persona,
      ),
    }))
  },

  removePersona: (id) => {
    set((state) => ({
      personas: state.personas.filter((persona) => persona.id !== id),
      bindings: state.bindings.filter((binding) => binding.personaId !== id),
    }))
  },

  addBinding: (binding) => {
    set((state) => ({
      bindings: [...state.bindings.filter((item) => item.id !== binding.id), binding],
    }))
  },

  updateBinding: (id, patch) => {
    set((state) => ({
      bindings: state.bindings.map((binding) =>
        binding.id === id ? { ...binding, ...patch } : binding,
      ),
    }))
  },

  removeBinding: (id) => {
    set((state) => ({
      bindings: state.bindings.filter((binding) => binding.id !== id),
    }))
  },

  bindingFor: (memberId) => {
    return get().bindings.find((binding) => binding.id === memberId)
  },

  personaForBinding: (binding) => {
    return get().personas.find((persona) => persona.id === binding.personaId)
  },

  toPayload: () => ({
    personas: get().personas,
    bindings: get().bindings,
  }),
}))
