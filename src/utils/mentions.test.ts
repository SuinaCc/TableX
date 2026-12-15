import { beforeAll, describe, expect, it } from 'vitest'
import { syncMembers } from '../data/cast'
import type { ModelEntry } from '../services/providers/types'
import { mentionedMemberIds } from './mentions'

const entry = (id: string, name: string): ModelEntry => ({
  id,
  name,
  preset: 'custom',
  model: `${id}-model`,
  baseUrl: '',
  apiKey: '',
  mode: 'api',
  webUrl: '',
})

describe('mentionedMemberIds', () => {
  beforeAll(() => {
    syncMembers([
      entry('claude', 'Claude'),
      entry('gpt', 'GPT'),
      entry('m-writer', '写作助手'),
      entry('m-long', '写作'),
    ])
  })

  it('returns mentioned room members in the order they appear', () => {
    const ids = mentionedMemberIds('@写作助手 和 @GPT 看一下，@Claude 收敛', [
      'claude',
      'gpt',
      'm-writer',
      'm-long',
    ])
    expect(ids).toEqual(['m-writer', 'gpt', 'claude'])
  })

  it('collapses duplicate mentions and keeps the first occurrence', () => {
    expect(
      mentionedMemberIds('@GPT @GPT 再说 @Claude', ['claude', 'gpt']),
    ).toEqual(['gpt', 'claude'])
  })

  it('ignores mentions outside the active room roster', () => {
    expect(mentionedMemberIds('@GPT @写作助手', ['claude', 'gpt'])).toEqual([
      'gpt',
    ])
  })

  it('matches by member id as well as display name', () => {
    expect(
      mentionedMemberIds('@m-writer 补充一下', ['m-writer', 'gpt']),
    ).toEqual(['m-writer'])
  })

  it('prefers the longer name when one name contains another', () => {
    expect(
      mentionedMemberIds('@写作 请继续', ['m-writer', 'm-long']),
    ).toEqual(['m-long'])
    expect(
      mentionedMemberIds('@写作助手 请继续', ['m-writer', 'm-long']),
    ).toEqual(['m-writer'])
  })

  it('returns empty when nothing is mentioned', () => {
    expect(mentionedMemberIds('大家继续', ['claude', 'gpt'])).toEqual([])
  })
})
