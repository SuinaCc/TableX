import { currentMembers, getAgent } from '../data/cast'
import type { AgentId, MentionTarget } from '../types'

type MentionName = { name: string; target: MentionTarget }

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function mentionNames(): MentionName[] {
  const names: MentionName[] = currentMembers().map((member) => ({
    name: member.name,
    target: member.id,
  }))
  names.push({ name: '全体成员', target: 'all' })
  names.push({ name: '你', target: 'you' })
  return names
}

function mentionPattern(): { pattern: RegExp; map: Map<string, MentionTarget> } {
  const map = new Map<string, MentionTarget>()
  for (const item of mentionNames()) {
    const key = item.name.trim()
    if (!key || map.has(key)) continue
    map.set(key, item.target)
  }
  const names = [...map.keys()]
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp)
  return {
    pattern: new RegExp(`@(${names.join('|')})(?![\\p{L}\\p{N}_-])`, 'gu'),
    map,
  }
}

export function mentionHref(target: MentionTarget): string {
  return `#mention-${target}`
}

export function targetFromHref(href: string): MentionTarget | null {
  if (!href.startsWith('#mention-')) return null
  const raw = href.slice('#mention-'.length)
  return raw || null
}

/** Turn plain @names into markdown links so the renderer can style them. */
export function mentionify(text: string): string {
  const { pattern, map } = mentionPattern()
  return text.replace(pattern, (match, name: string) => {
    const target = map.get(name)
    return target ? `[${match}](${mentionHref(target)})` : match
  })
}

export function extractMentions(text: string): MentionTarget[] {
  const { pattern, map } = mentionPattern()
  const found = new Set<MentionTarget>()
  for (const match of text.matchAll(pattern)) {
    const target = map.get(match[1])
    if (target) found.add(target)
  }
  return [...found]
}

/**
 * Resolve @mentions to room member ids, preserving the order they appear in
 * the text. Only ids present in `members` are returned, and duplicates are
 * collapsed. Unlike `extractMentions` this is scoped to the active room's
 * roster (which may include custom `m-*` members).
 */
export function mentionedMemberIds(text: string, members: AgentId[]): AgentId[] {
  const aliases: Array<{ alias: string; id: AgentId }> = []
  for (const id of members) {
    const name = getAgent(id).name.trim()
    if (name) aliases.push({ alias: name, id })
    aliases.push({ alias: id, id })
  }
  // Longest alias first so a name that contains another name matches fully.
  aliases.sort((a, b) => b.alias.length - a.alias.length)
  const pattern = new RegExp(
    `@(${aliases.map((entry) => escapeRegExp(entry.alias)).join('|')})(?![\\p{L}\\p{N}_-])`,
    'giu',
  )
  const aliasMap = new Map<string, AgentId>()
  for (const entry of aliases) aliasMap.set(entry.alias.toLowerCase(), entry.id)
  const found: AgentId[] = []
  const seen = new Set<AgentId>()
  for (const match of text.matchAll(pattern)) {
    const id = aliasMap.get(match[1].toLowerCase())
    if (id && !seen.has(id)) {
      seen.add(id)
      found.push(id)
    }
  }
  return found
}
