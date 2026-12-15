import type { SkillDefinition } from './types'

export interface SkillRegistry {
  register: (skill: SkillDefinition) => boolean
  get: (skillId: string) => SkillDefinition | undefined
  list: () => SkillDefinition[]
  setEnabled: (skillId: string, enabled: boolean) => boolean
}

function isValid(skill: SkillDefinition): boolean {
  if (!skill.id.trim() || !skill.name.trim() || !skill.version.trim()) return false
  if (skill.steps.length === 0) return false

  const stepIds = new Set<string>()
  for (const step of skill.steps) {
    if (!step.id.trim() || !step.title.trim()) return false
    if (stepIds.has(step.id)) return false
    stepIds.add(step.id)
  }

  for (const step of skill.steps) {
    for (const dep of step.dependsOn) {
      if (!stepIds.has(dep)) return false
    }
  }
  return true
}

export function createSkillRegistry(): SkillRegistry {
  const skills = new Map<string, SkillDefinition>()

  return {
    register(skill) {
      if (!isValid(skill) || skills.has(skill.id)) return false
      skills.set(skill.id, { ...skill })
      return true
    },
    get(skillId) {
      return skills.get(skillId)
    },
    list() {
      return Array.from(skills.values())
    },
    setEnabled(skillId, enabled) {
      const skill = skills.get(skillId)
      if (!skill) return false
      skills.set(skillId, { ...skill, enabled })
      return true
    },
  }
}
