import { describe, expect, it } from 'vitest'
import type { ChatMessage, TaskSpec } from '../types'
import { followUpPrompt, parseDeliverable } from './roundtable'

const task: TaskSpec = {
  title: '产品评审',
  goal: '决定首版范围',
  deliverable: '评审方案',
  constraints: ['本地优先'],
  budgetTokens: 12000,
}

describe('parseDeliverable', () => {
  it('reads the title, summary and sections from Markdown', () => {
    const markdown = [
      '```markdown',
      '# 首版方案',
      '',
      '> 先做本地笔记，再补协作。',
      '',
      '## 目标用户',
      '个人知识工作者。',
      '',
      '## 取舍',
      '- 不做实时协作',
      '- 不做移动端',
      '```',
    ].join('\n')

    const deliverable = parseDeliverable(markdown, task)
    expect(deliverable.title).toBe('首版方案')
    expect(deliverable.summary).toBe('先做本地笔记，再补协作。')
    expect(deliverable.sections.map((section) => section.heading)).toEqual([
      '目标用户',
      '取舍',
    ])
    expect(deliverable.sections[1].body).toContain('不做实时协作')
    expect(deliverable.filename.endsWith('.md')).toBe(true)
  })

  it('falls back to the task title when the model omits one', () => {
    const deliverable = parseDeliverable('## 结论\n先做最小版本。', task)
    expect(deliverable.title).toBe(task.title)
    expect(deliverable.sections).toHaveLength(1)
  })
})

describe('followUpPrompt', () => {
  const messages: ChatMessage[] = [
    { id: '1', kind: 'message', author: 'claude', text: '先收敛范围。' },
    { id: '2', kind: 'message', author: 'you', text: '上一轮追问' },
    { id: '3', kind: 'message', author: 'gpt', text: '建议先做本地。' },
    { id: '4', kind: 'message', author: 'you', text: '这轮追问' },
  ]

  it('appends the question once and keeps earlier discussion', () => {
    const prompt = followUpPrompt({
      task,
      deliverable: null,
      messages,
      question: '这轮追问',
    })
    expect(prompt).toContain('先收敛范围。')
    expect(prompt).toContain('上一轮追问')
    expect(prompt.endsWith('请直接回答这条追问。')).toBe(true)
    expect(prompt).toContain('用户追问：\n这轮追问')
    expect(prompt.match(/这轮追问/g)).toHaveLength(1)
  })

  it('includes the deliverable summary when one exists', () => {
    const prompt = followUpPrompt({
      task,
      deliverable: {
        title: '首版方案',
        summary: '本地优先',
        sections: [{ heading: '取舍', body: '不做实时协作' }],
        filename: 'plan.md',
      },
      messages,
      question: '为什么不做协作？',
    })
    expect(prompt).toContain('# 首版方案')
    expect(prompt).toContain('本地优先')
    expect(prompt).toContain('## 取舍')
  })
})
