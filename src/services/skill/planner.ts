import type { SkillDefinition, SkillPlan, SkillTaskDraft } from './types'

/** Expand an enabled skill into ordered task drafts, preserving step dependencies. */
export function planSkill(skill: SkillDefinition): SkillPlan {
  const steps: SkillTaskDraft[] = skill.steps.map((step) => ({
    title: step.title,
    description: step.description,
    dependencies: [...step.dependsOn],
  }))
  return { skillId: skill.id, steps }
}
