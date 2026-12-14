import { describe, expect, it } from 'vitest'
import { defaultConfigs } from '../services/providers/defaults'
import {
  configsFromModels,
  normalizeModelEntries,
} from './useProviderStore'
import type { ModelEntry } from '../services/providers/types'

function entry(patch: Partial<ModelEntry> & { id: string }): ModelEntry {
  return {
    agent: null,
    apiKey: '',
    model: 'deepseek-chat',
    baseUrl: 'https://api.deepseek.com/v1',
    preset: 'deepseek',
    protocol: 'openai',
    extraModels: [],
    mode: 'api',
    ...patch,
  }
}

describe('model library', () => {
  it('seeds one model per member from legacy configs', () => {
    const models = normalizeModelEntries(undefined, defaultConfigs)
    expect(models.map((model) => model.agent)).toEqual([
      'claude',
      'gpt',
      'gemini',
    ])
    expect(models.map((model) => model.id)).toEqual([
      'claude',
      'gpt',
      'gemini',
    ])
    expect(models[0].preset).toBe('anthropic')
  })

  it('keeps one model per member and unassigns duplicates', () => {
    const models = normalizeModelEntries(
      [
        entry({ id: 'm-a', agent: 'claude', model: 'deepseek-chat' }),
        entry({ id: 'm-b', agent: 'claude', model: 'deepseek-reasoner' }),
        entry({ id: 'm-a', agent: null }),
        entry({ id: '../bad', agent: null }),
      ],
      defaultConfigs,
    )
    expect(models.map((model) => model.id)).toEqual([
      'm-a',
      'm-b',
      'gpt',
      'gemini',
    ])
    expect(models[0].agent).toBe('claude')
    expect(models[1].agent).toBeNull()
  })

  it('fills missing members from the legacy fallback', () => {
    const models = normalizeModelEntries(
      [entry({ id: 'm-a', agent: 'gpt', model: 'deepseek-chat' })],
      defaultConfigs,
    )
    expect(models.find((model) => model.agent === 'gpt')?.id).toBe('m-a')
    expect(models.find((model) => model.agent === 'claude')?.preset).toBe(
      'anthropic',
    )
    expect(models.find((model) => model.agent === 'gemini')?.preset).toBe(
      'google',
    )
  })

  it('mirrors assigned entries into runtime configs', () => {
    const models = [
      entry({ id: 'm-claude', agent: 'claude', model: 'deepseek-chat' }),
      entry({ id: 'm-gpt', agent: 'gpt' }),
      entry({ id: 'm-free', agent: null, model: 'qwen-max' }),
    ]
    const configs = configsFromModels(models, defaultConfigs)
    expect(configs.claude.model).toBe('deepseek-chat')
    expect(configs.claude.secretId).toBe('m-claude')
    expect(configs.claude.preset).toBe('deepseek')
    expect(configs.gpt.secretId).toBe('m-gpt')
    expect(configs.gemini.secretId).toBe('gemini')
    expect(configs.gemini.preset).toBe('google')
  })

  it('only allows web mode on the member’s own vendor', () => {
    const models = [
      entry({
        id: 'm-a',
        agent: 'claude',
        preset: 'anthropic',
        mode: 'web',
      }),
      entry({
        id: 'm-b',
        agent: 'gpt',
        preset: 'deepseek',
        mode: 'web',
      }),
    ]
    const configs = configsFromModels(models, defaultConfigs)
    expect(configs.claude.mode).toBe('web')
    expect(configs.gpt.mode).toBe('api')
  })
})
