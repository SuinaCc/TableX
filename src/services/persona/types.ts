/**
 * Phase 1: independent Persona layer.
 *
 * Boundary enforced here (see ROADMAP.md §6):
 *   Model ≠ Persona ≠ AgentMember ≠ Agent
 *
 * - `ModelEntry` (providers/types.ts) stays the model/provider configuration.
 * - `Persona` is the reusable thinking style, expertise and behavior rules.
 * - `AgentMember` binds one persona to one model for one roundtable slot.
 * - The execution `Agent` (Phase 3) is a runtime instance and must not reuse
 *   these member bindings as its identity.
 */

export type PersonaRole = 'host' | 'member'

/** Reusable personality profile, decoupled from any concrete model. */
export interface Persona {
  id: string
  name: string
  avatar?: string
  description: string
  background: string
  personality: string[]
  expertise: string[]
  thinkingStyle: string
  communicationStyle: string
  behaviorRules: string[]
  constraints: string[]
  /** Optional fully authored persona prompt; when present it replaces the
   *  assembled persona section, but task/context sections are still appended. */
  systemPrompt?: string
  version: number
  createdAt: number
  updatedAt: number
}

/** A concrete roundtable slot: one persona bound to one model. */
export interface AgentMember {
  id: string
  personaId: string
  modelId: string
  role: PersonaRole
  enabled: boolean
}

/** Persisted payload shared by the browser localStorage and Tauri seams. */
export interface PersonaStorePayload {
  personas: Persona[]
  bindings: AgentMember[]
}

export const PERSONA_ID_PATTERN = /^[A-Za-z0-9-]{1,64}$/

export function isPersonaId(value: string): boolean {
  return PERSONA_ID_PATTERN.test(value)
}
