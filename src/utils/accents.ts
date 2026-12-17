export type AccentId = 'blue' | 'violet' | 'green'

export type AccentPreset = {
  id: AccentId
  label: string
  swatch: string
  dark: {
    accent: string
    strong: string
    soft: string
    bubble: [string, string]
  }
  light: {
    accent: string
    strong: string
    soft: string
    bubble: [string, string]
  }
}

/*
 * All presets stay within the brand's restrained green/gray-green family per
 * Visual Direction 1.0. Accent ids are stable (persisted in prefs), so the
 * three options are relabeled rather than renamed.
 */
export const ACCENTS: Record<AccentId, AccentPreset> = {
  blue: {
    id: 'blue',
    label: '松绿（品牌）',
    swatch: '#526b5d',
    dark: {
      accent: '#7c9c8a',
      strong: '#95b3a2',
      soft: '#2c3a32',
      bubble: ['#7c9c8a', '#6b8b79'],
    },
    light: {
      accent: '#526b5d',
      strong: '#3f574a',
      soft: '#e9f0ea',
      bubble: ['#526b5d', '#455c4f'],
    },
  },
  violet: {
    id: 'violet',
    label: '灰蓝',
    swatch: '#6b7f95',
    dark: {
      accent: '#8ba3ba',
      strong: '#a6bbce',
      soft: '#2c3742',
      bubble: ['#8ba3ba', '#7690a8'],
    },
    light: {
      accent: '#6b7f95',
      strong: '#55697f',
      soft: '#e9eef3',
      bubble: ['#6b7f95', '#5c7087'],
    },
  },
  green: {
    id: 'green',
    label: '橄榄',
    swatch: '#7a804f',
    dark: {
      accent: '#9aa260',
      strong: '#b2b979',
      soft: '#343627',
      bubble: ['#9aa260', '#89914f'],
    },
    light: {
      accent: '#7a804f',
      strong: '#636941',
      soft: '#eff1e3',
      bubble: ['#7a804f', '#6c7246'],
    },
  },
}

export const ACCENT_IDS: AccentId[] = ['blue', 'violet', 'green']

export function isAccentId(value: unknown): value is AccentId {
  return (
    typeof value === 'string' && (ACCENT_IDS as string[]).includes(value)
  )
}
