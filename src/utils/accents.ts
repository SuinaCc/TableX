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
 * Visual Direction 2.0 (Crafted Calm). Accent ids are stable (persisted in
 * prefs), so the three options are relabeled rather than renamed.
 */
export const ACCENTS: Record<AccentId, AccentPreset> = {
  blue: {
    id: 'blue',
    label: '松绿（品牌）',
    swatch: '#2f5d4a',
    dark: {
      accent: '#8fbca3',
      strong: '#a5cbb6',
      soft: '#22342a',
      bubble: ['#8fbca3', '#7dab91'],
    },
    light: {
      accent: '#2f5d4a',
      strong: '#254b3c',
      soft: '#e3eee7',
      bubble: ['#2f5d4a', '#264e3e'],
    },
  },
  violet: {
    id: 'violet',
    label: '灰蓝',
    swatch: '#47657f',
    dark: {
      accent: '#86a7c0',
      strong: '#9dbad0',
      soft: '#1f2e38',
      bubble: ['#86a7c0', '#7394ad'],
    },
    light: {
      accent: '#47657f',
      strong: '#39546b',
      soft: '#e6edf2',
      bubble: ['#47657f', '#3c5870'],
    },
  },
  green: {
    id: 'green',
    label: '橄榄',
    swatch: '#6c7240',
    dark: {
      accent: '#a3ab6a',
      strong: '#b8c081',
      soft: '#2c2f1e',
      bubble: ['#a3ab6a', '#91995a'],
    },
    light: {
      accent: '#6c7240',
      strong: '#585e32',
      soft: '#eef0e1',
      bubble: ['#6c7240', '#5e6337'],
    },
  },
}

export const ACCENT_IDS: AccentId[] = ['blue', 'violet', 'green']

export function isAccentId(value: unknown): value is AccentId {
  return (
    typeof value === 'string' && (ACCENT_IDS as string[]).includes(value)
  )
}
