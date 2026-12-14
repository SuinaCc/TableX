import { describe, expect, it } from 'vitest'
import { defaultConfigs } from '../services/providers/defaults'
import {
  configsFromModels,
  normalizeModelEntries,
  refreshSeedModels,
} from './useProviderStore'
import type { ModelEntry } from '../services/providers/types'

function entry(patch: Partial<ModelEntry> & { id: string }): ModelEntry {
  return {
    name: '',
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
  it('seeds the three built-in members when nothing is stored', () => {
    const models = normalizeModelEntries(undefined, defaultConfigs)
    expect(models.map((model) => model.id)).toEqual([
      'claude',
      'gpt',
      'gemini',
    ])
    expect(models.map((model) => model.name)).toEqual([
      'Claude',
      'GPT',
      'Gemini',
    ])
    expect(models[0].preset).toBe('anthropic')
  })

  it('treats every saved model as a member and drops duplicate ids', () => {
    const models = normalizeModelEntries(
      [
        entry({ id: 'm-a', model: 'deepseek-chat' }),
        entry({ id: 'm-b', model: 'deepseek-reasoner' }),
        entry({ id: 'm-a', model: 'qwen-max' }),
        entry({ id: '../bad' }),
      ],
      defaultConfigs,
    )
    expect(models.map((model) => model.id)).toEqual(['m-a', 'm-b'])
    expect(models[0].model).toBe('deepseek-chat')
    expect(models[1].model).toBe('deepseek-reasoner')
  })

  it('refreshes untouched built-in members to the latest default model', () => {
    const legacy = entry({
      id: 'gpt',
      name: 'GPT',
      model: 'gpt-4.1',
      preset: 'openai',
      baseUrl: 'https://api.openai.com/v1',
    })
    const tuned = entry({
      id: 'gemini',
      name: 'Gemini',
      model: 'gemini-2.5-pro',
      preset: 'google',
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
      hasKey: true,
    })
    const models = refreshSeedModels(
      normalizeModelEntries([legacy, tuned], defaultConfigs),
    )
    expect(models[0].model).toBe(defaultConfigs.gpt.model)
    expect(models[1].model).toBe('gemini-2.5-pro')
  })

  it('ignores legacy agent assignments', () => {
    const models = normalizeModelEntries(
      [
        {
          ...entry({ id: 'm-a', name: '写作' }),
          agent: 'claude',
        } as ModelEntry,
      ],
      defaultConfigs,
    )
    expect(models).toHaveLength(1)
    expect(models[0].name).toBe('写作')
    expect('agent' in models[0]).toBe(false)
  })

  it('mirrors every member into runtime configs', () => {
    const models = [
      entry({ id: 'm-claude', preset: 'deepseek', model: 'deepseek-chat' }),
      entry({ id: 'm-gpt' }),
      entry({ id: 'm-free', model: 'qwen-max' }),
    ]
    const configs = configsFromModels(models)
    expect(Object.keys(configs)).toEqual(['m-claude', 'm-gpt', 'm-free'])
    expect(configs['m-claude'].model).toBe('deepseek-chat')
    expect(configs['m-claude'].secretId).toBe('m-claude')
    expect(configs['m-claude'].preset).toBe('deepseek')
    expect(configs['m-gpt'].secretId).toBe('m-gpt')
  })

  it('enables web mode for any model with a web URL', () => {
    const models = [
      entry({ id: 'm-a', preset: 'anthropic', mode: 'web' }),
      entry({ id: 'm-b', preset: 'deepseek', mode: 'web' }),
      entry({
        id: 'm-c',
        preset: 'custom',
        mode: 'web',
        webUrl: ' https://chat.example.com/ ',
      }),
      entry({ id: 'm-d', preset: 'custom', mode: 'web' }),
    ]
    const configs = configsFromModels(models)
    expect(configs['m-a'].mode).toBe('web')
    expect(configs['m-a'].webUrl).toBe('https://claude.ai/new')
    expect(configs['m-b'].mode).toBe('web')
    expect(configs['m-b'].webUrl).toBe('https://chat.deepseek.com/')
    expect(configs['m-c'].webUrl).toBe('https://chat.example.com/')
    expect(configs['m-d'].webUrl).toBe('')
  })
})
