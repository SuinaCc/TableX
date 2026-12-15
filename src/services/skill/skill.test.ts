import { describe, expect, it } from 'vitest'
import { createSkillRegistry } from './registry'
import { planSkill } from './planner'
import type { SkillDefinition } from './types'

const base: SkillDefinition = {
  id: 'code-review',
  name: '代码审查',
  description: '按清单审查变更',
  version: '1.0.0',
  enabled: true,
  conditions: ['存在代码变更'],
  requiredTools: ['read-files'],
  inputs: ['变更文件列表'],
  outputs: ['审查结论与问题清单'],
  steps: [
    { id: 's1', title: '读取变更', description: '收集受影响文件', dependsOn: [] },
    { id: 's2', title: '核对清单', description: '对照审查规则', dependsOn: ['s1'] },
  ],
}

describe('skill registry', () => {
  it('registers a valid skill and rejects duplicates and broken dependencies', () => {
    const registry = createSkillRegistry()
    expect(registry.register(base)).toBe(true)
    expect(registry.register(base)).toBe(false)

    const broken: SkillDefinition = {
      ...base,
      id: 'broken',
      steps: [{ id: 's1', title: 'x', description: 'y', dependsOn: ['missing'] }],
    }
    expect(registry.register(broken)).toBe(false)
  })

  it('toggles enabled state', () => {
    const registry = createSkillRegistry()
    registry.register(base)
    expect(registry.setEnabled('code-review', false)).toBe(true)
    expect(registry.get('code-review')?.enabled).toBe(false)
    expect(registry.setEnabled('missing', false)).toBe(false)
  })
})

describe('skill planner', () => {
  it('expands steps into ordered drafts with preserved dependencies', () => {
    const plan = planSkill(base)
    expect(plan.skillId).toBe('code-review')
    expect(plan.steps.map((step) => step.title)).toEqual(['读取变更', '核对清单'])
    expect(plan.steps[1].dependencies).toEqual(['s1'])
  })
})
