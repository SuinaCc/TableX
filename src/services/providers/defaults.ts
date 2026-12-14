import type { ProviderConfigs } from './types'
import { defaultPresetIds, presetById } from './presets'

function defaultsFor(agent: 'claude' | 'gpt' | 'gemini'): ProviderConfigs['claude'] {
  const preset = presetById(defaultPresetIds[agent])!
  return {
    apiKey: '',
    model: preset.models[0] ?? '',
    baseUrl: preset.baseUrl,
    preset: preset.id,
    protocol: preset.protocol,
    extraModels: [],
    mode: 'api',
  }
}

export const defaultConfigs: ProviderConfigs = {
  claude: defaultsFor('claude'),
  gpt: defaultsFor('gpt'),
  gemini: defaultsFor('gemini'),
}
