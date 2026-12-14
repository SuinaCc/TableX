import type { MentionTarget } from '../types'

const MENTION_PATTERN =
  /@(Claude|GPT|Gemini|全体成员|你)(?![A-Za-z一-龥])/g

const nameToTarget: Record<string, MentionTarget> = {
  Claude: 'claude',
  GPT: 'gpt',
  Gemini: 'gemini',
  全体成员: 'all',
  你: 'you',
}

const targetToName: Record<MentionTarget, string> = {
  claude: 'Claude',
  gpt: 'GPT',
  gemini: 'Gemini',
  you: '你',
  all: '全体成员',
}

export function mentionHref(target: MentionTarget): string {
  return `#mention-${target}`
}

export function targetFromHref(href: string): MentionTarget | null {
  if (!href.startsWith('#mention-')) return null
  const raw = href.slice('#mention-'.length)
  return raw in targetToName ? (raw as MentionTarget) : null
}

/** Turn plain @names into markdown links so the renderer can style them. */
export function mentionify(text: string): string {
  return text.replace(MENTION_PATTERN, (match, name: string) => {
    const target = nameToTarget[name]
    return target ? `[${match}](${mentionHref(target)})` : match
  })
}

export function extractMentions(text: string): MentionTarget[] {
  const found = new Set<MentionTarget>()
  for (const match of text.matchAll(MENTION_PATTERN)) {
    const target = nameToTarget[match[1]]
    if (target) found.add(target)
  }
  return [...found]
}
