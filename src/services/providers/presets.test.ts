import { describe, expect, it } from 'vitest'
import { defaultConfigs } from './defaults'
import {
  allowsKeyless,
  inferPresetByBaseUrl,
  presetById,
  providerPresets,
} from './presets'
import { priceFor } from '../usage'

describe('provider presets', () => {
  it('has unique ids and a usable endpoint for every preset', () => {
    const ids = providerPresets.map((preset) => preset.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const preset of providerPresets) {
      expect(preset.label.length).toBeGreaterThan(0)
      expect(['anthropic', 'openai', 'gemini']).toContain(preset.protocol)
      if (preset.id !== 'custom') {
        expect(preset.baseUrl).toMatch(/^https?:\/\//)
      }
    }
  })

  it('infers presets from common base URLs', () => {
    expect(inferPresetByBaseUrl('https://api.deepseek.com/v1')?.id).toBe(
      'deepseek',
    )
    expect(
      inferPresetByBaseUrl(
        'https://dashscope.aliyuncs.com/compatible-mode/v1',
      )?.id,
    ).toBe('qwen')
    expect(inferPresetByBaseUrl('https://openrouter.ai/api/v1')?.id).toBe(
      'openrouter',
    )
    expect(inferPresetByBaseUrl('http://localhost:11434/v1')?.id).toBe('ollama')
    expect(inferPresetByBaseUrl('https://example.com/v1')).toBeUndefined()
  })

  it('allows keyless local endpoints', () => {
    expect(allowsKeyless({ preset: 'ollama' })).toBe(true)
    expect(allowsKeyless({ preset: 'custom' })).toBe(true)
    expect(allowsKeyless({ baseUrl: 'http://127.0.0.1:8000/v1' })).toBe(true)
    expect(allowsKeyless({ preset: 'deepseek' })).toBe(false)
    expect(allowsKeyless({ preset: 'openrouter' })).toBe(false)
  })

  it('keeps the default agent bindings', () => {
    expect(defaultConfigs.claude.preset).toBe('anthropic')
    expect(defaultConfigs.gpt.preset).toBe('openai')
    expect(defaultConfigs.gemini.preset).toBe('google')
    expect(presetById(defaultConfigs.claude.preset)?.protocol).toBe('anthropic')
  })

  it('prices common non-first-party models instead of the agent fallback', () => {
    expect(priceFor('gpt', 'deepseek-chat').input).toBeLessThan(1)
    expect(priceFor('gpt', 'qwen-plus').output).toBeLessThan(2)
    expect(priceFor('claude', 'anthropic/claude-sonnet-4.5').input).toBe(3)
  })
})
