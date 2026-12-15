/**
 * Phase 5: Skill system model.
 *
 * A Skill is a reusable working method for a class of tasks: conditions,
 * ordered steps, required tools and input/output contracts. It is distinct
 * from a Tool (an execution capability) and from an Agent (a run instance).
 */

export interface SkillStep {
  id: string
  title: string
  description: string
  dependsOn: string[]
}

export interface SkillDefinition {
  id: string
  name: string
  description: string
  version: string
  enabled: boolean
  conditions: string[]
  requiredTools: string[]
  inputs: string[]
  outputs: string[]
  steps: SkillStep[]
}

export interface SkillTaskDraft {
  title: string
  description: string
  /** Source step ids this draft depends on; resolved to task ids by the planner caller. */
  dependencies: string[]
}

export interface SkillPlan {
  skillId: string
  steps: SkillTaskDraft[]
}
