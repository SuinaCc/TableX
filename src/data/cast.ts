import type { Agent, AgentId, AuthorId, AuthorProfile } from '../types'
import type { ModelEntry } from '../services/providers/types'
import { presetById } from '../services/providers/presets'

/**
 * Member profiles are derived from the model library: every saved model is a
 * member. This registry is refreshed synchronously by the provider store so
 * components can resolve a member id without prop-drilling the whole list.
 */
const builtins: Record<string, Agent> = {
  claude: {
    id: 'claude',
    name: 'Claude',
    model: 'Claude Opus 5.5',
    role: '主持 · 产品',
    tagline: '把讨论收敛成决策',
    color: '#d97757',
    gradient: 'linear-gradient(135deg, #f0b28f, #b85c3e)',
    avatar: 'C',
  },
  gpt: {
    id: 'gpt',
    name: 'GPT',
    model: 'GPT',
    role: '设计 · 体验',
    tagline: '盯着用户的手感',
    color: '#10a37f',
    gradient: 'linear-gradient(135deg, #6ee7c8, #0a8f6f)',
    avatar: 'G',
  },
  gemini: {
    id: 'gemini',
    name: 'Gemini',
    model: 'Gemini',
    role: '技术 · 风险',
    tagline: '先问成本和边界',
    color: '#7c8cff',
    gradient: 'linear-gradient(135deg, #9db4ff, #5b5bff)',
    avatar: '✦',
  },
}

const palette: Array<{ color: string; gradient: string }> = [
  { color: '#e5484d', gradient: 'linear-gradient(135deg, #ff9b9e, #c62a2f)' },
  { color: '#f5a524', gradient: 'linear-gradient(135deg, #ffd48a, #d98200)' },
  { color: '#12a594', gradient: 'linear-gradient(135deg, #7fe3d6, #0b7f73)' },
  { color: '#8e4ec6', gradient: 'linear-gradient(135deg, #c9a4ec, #6f35a8)' },
  { color: '#e93d82', gradient: 'linear-gradient(135deg, #ff9cc0, #c12561)' },
  { color: '#3e63dd', gradient: 'linear-gradient(135deg, #9db4ff, #2f4dbb)' },
  { color: '#30a46c', gradient: 'linear-gradient(135deg, #9aebc0, #1f7d4d)' },
  { color: '#ab6400', gradient: 'linear-gradient(135deg, #f2c27b, #8a4f00)' },
]

const removed: AuthorProfile = {
  name: '已移除成员',
  avatar: '?',
  color: '#8b8f98',
  gradient: 'linear-gradient(135deg, #b9bdc6, #777c87)',
}

export const self: AuthorProfile = {
  name: '你',
  avatar: '你',
  color: '#0a84ff',
  gradient: 'linear-gradient(135deg, #64d2ff, #0a84ff)',
}

let registry: Record<string, Agent> = { ...builtins }
let memberOrder: AgentId[] = ['claude', 'gpt', 'gemini']

export function defaultMemberName(id: string): string {
  return builtins[id]?.name ?? ''
}

function firstGlyph(name: string): string {
  const trimmed = name.trim()
  if (!trimmed) return '·'
  return Array.from(trimmed)[0].slice(0, 2)
}

function profileFor(entry: ModelEntry, index: number): Agent {
  const preset = presetById(entry.preset)
  const name =
    entry.name?.trim() ||
    builtins[entry.id]?.name ||
    preset?.label ||
    entry.model ||
    '成员'
  const colors = palette[index % palette.length]
  return {
    id: entry.id,
    name,
    model: entry.model || preset?.models[0] || '',
    role: preset?.label ?? '成员',
    tagline: entry.model || preset?.label || '',
    color: colors.color,
    gradient: colors.gradient,
    avatar: firstGlyph(name),
  }
}

/** Refresh the member registry from the saved model list. */
export function syncMembers(models: ModelEntry[]): void {
  const next: Record<string, Agent> = {}
  const order: string[] = []
  models.forEach((entry, index) => {
    if (!entry?.id) return
    const base = builtins[entry.id] ?? profileFor(entry, index)
    const name = entry.name?.trim() || base.name
    next[entry.id] = {
      ...base,
      id: entry.id,
      name,
      model: entry.model || base.model,
      avatar: base === builtins[entry.id] ? base.avatar : firstGlyph(name),
    }
    order.push(entry.id)
  })
  registry = next
  memberOrder = order
}

/** Resolve a member profile; deleted members still render as a tombstone. */
export function getAgent(id: AgentId): Agent {
  const found = registry[id]
  if (found) return found
  const builtin = builtins[id]
  if (builtin) return builtin
  return {
    ...removed,
    id,
    model: '',
    role: '已移除',
    tagline: '',
  }
}

export function memberIds(): AgentId[] {
  return [...memberOrder]
}

export function currentMembers(): Agent[] {
  return memberOrder.map((id) => getAgent(id))
}

export function getAuthor(author: AuthorId): AuthorProfile {
  return author === 'you' ? self : getAgent(author)
}
