import type { Agent, AgentId, AuthorId, AuthorProfile } from '../types'

export const agents: Record<AgentId, Agent> = {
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

export const self: AuthorProfile = {
  name: '你',
  avatar: '你',
  color: '#0a84ff',
  gradient: 'linear-gradient(135deg, #64d2ff, #0a84ff)',
}

export const participantIds: AgentId[] = ['claude', 'gpt', 'gemini']

export function getAuthor(author: AuthorId): AuthorProfile {
  return author === 'you' ? self : agents[author]
}
