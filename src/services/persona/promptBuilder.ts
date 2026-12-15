import type { Persona } from './types'

export interface PersonaPromptInput {
  baseRules: string[]
  persona: Persona
  task?: string
  agenda?: string
  roundtableContext?: string
}

function bullet(items: string[]): string {
  return items.map((item) => `- ${item.trim()}`).join('\n')
}

function section(title: string, body: string): string | null {
  const trimmed = body.trim()
  if (!trimmed) return null
  return `## ${title}\n${trimmed}`
}

/**
 * Assemble the system prompt from independently managed parts. Empty sections
 * are skipped; order is fixed so prompt composition stays testable and does not
 * scatter persona wording across business modules.
 */
export function buildPersonaSystemPrompt(input: PersonaPromptInput): string {
  const { baseRules, persona, task, agenda, roundtableContext } = input
  const sections: string[] = []

  const rules = baseRules.map((rule) => rule.trim()).filter(Boolean)
  const rulesSection = section('基础规则', rules.join('\n'))
  if (rulesSection) sections.push(rulesSection)

  if (persona.systemPrompt && persona.systemPrompt.trim()) {
    const authored = section('人格设定', persona.systemPrompt.trim())
    if (authored) sections.push(authored)
  } else {
    const background = section('背景', persona.background)
    if (background) sections.push(background)

    const personality = section('性格', bullet(persona.personality))
    if (personality) sections.push(personality)

    const expertise = section('专业领域', bullet(persona.expertise))
    if (expertise) sections.push(expertise)

    const thinking = section('思维方式', persona.thinkingStyle)
    if (thinking) sections.push(thinking)

    const communication = section('表达习惯', persona.communicationStyle)
    if (communication) sections.push(communication)

    const behavior = section('行为约束', bullet(persona.behaviorRules))
    if (behavior) sections.push(behavior)

    const constraints = section('附加约束', bullet(persona.constraints))
    if (constraints) sections.push(constraints)
  }

  const taskSection = section('当前任务', task ?? '')
  if (taskSection) sections.push(taskSection)

  const agendaSection = section('当前议程', agenda ?? '')
  if (agendaSection) sections.push(agendaSection)

  const contextSection = section('圆桌上下文', roundtableContext ?? '')
  if (contextSection) sections.push(contextSection)

  return sections.join('\n\n')
}
