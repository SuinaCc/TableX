import { describe, expect, it } from 'vitest'
import { buildPersonaSystemPrompt } from './promptBuilder'
import type { Persona } from './types'

const persona: Persona = {
  id: 'persona-test',
  name: '测试人格',
  description: '用于测试',
  background: '一位负责方案评审的成员。',
  personality: ['严谨', '直接'],
  expertise: ['后端设计', '数据库'],
  thinkingStyle: '先确认约束，再评估可行性。',
  communicationStyle: '先给结论，再讲理由。',
  behaviorRules: ['分歧要说明代价'],
  constraints: ['不编造工具结果'],
  version: 1,
  createdAt: 1,
  updatedAt: 1,
}

describe('buildPersonaSystemPrompt', () => {
  it('assembles rules, persona fields and task context in fixed order', () => {
    const prompt = buildPersonaSystemPrompt({
      baseRules: ['使用简体中文回答', '先给判断'],
      persona,
      task: '评估首版范围',
      agenda: '独立初稿 → 交叉评审',
      roundtableContext: '成员：主持人 / 架构师 / 审计师',
    })

    expect(prompt).toContain('## 基础规则')
    expect(prompt).toContain('使用简体中文回答')
    expect(prompt).toContain('## 背景')
    expect(prompt).toContain('## 性格')
    expect(prompt).toContain('## 专业领域')
    expect(prompt).toContain('## 思维方式')
    expect(prompt).toContain('## 表达习惯')
    expect(prompt).toContain('## 当前任务')
    expect(prompt).toContain('评估首版范围')
    expect(prompt).toContain('## 当前议程')
    expect(prompt).toContain('## 圆桌上下文')
  })

  it('skips empty optional sections', () => {
    const minimal: Persona = { ...persona, expertise: [], constraints: [] }
    const prompt = buildPersonaSystemPrompt({ baseRules: [], persona: minimal })
    expect(prompt).not.toContain('## 专业领域')
    expect(prompt).not.toContain('## 附加约束')
    expect(prompt).toContain('## 背景')
  })

  it('uses authored systemPrompt instead of assembled persona sections', () => {
    const authored: Persona = {
      ...persona,
      systemPrompt: '你是一名持怀疑态度的审计师，重点检查假设与漏洞。',
    }
    const prompt = buildPersonaSystemPrompt({ baseRules: [], persona: authored })
    expect(prompt).toContain('## 人格设定')
    expect(prompt).toContain('持怀疑态度的审计师')
    expect(prompt).not.toContain('## 性格')
    expect(prompt).not.toContain('## 专业领域')
  })
})
