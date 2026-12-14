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

export const ACCENTS: Record<AccentId, AccentPreset> = {
  blue: {
    id: 'blue',
    label: '系统蓝',
    swatch: '#0a84ff',
    dark: {
      accent: '#0a84ff',
      strong: '#0071e3',
      soft: 'rgba(10, 132, 255, 0.14)',
      bubble: ['#2b9bff', '#0a6cff'],
    },
    light: {
      accent: '#007aff',
      strong: '#0071e3',
      soft: 'rgba(0, 122, 255, 0.1)',
      bubble: ['#2b9bff', '#0071e3'],
    },
  },
  violet: {
    id: 'violet',
    label: '紫罗兰',
    swatch: '#8b5cf6',
    dark: {
      accent: '#a78bfa',
      strong: '#7c3aed',
      soft: 'rgba(139, 92, 246, 0.18)',
      bubble: ['#a78bfa', '#6d28d9'],
    },
    light: {
      accent: '#7c3aed',
      strong: '#6d28d9',
      soft: 'rgba(124, 58, 237, 0.11)',
      bubble: ['#8b5cf6', '#6d28d9'],
    },
  },
  green: {
    id: 'green',
    label: '青绿',
    swatch: '#10a37f',
    dark: {
      accent: '#34d399',
      strong: '#059669',
      soft: 'rgba(16, 163, 127, 0.18)',
      bubble: ['#34d399', '#059669'],
    },
    light: {
      accent: '#0e9f7a',
      strong: '#047857',
      soft: 'rgba(16, 163, 127, 0.12)',
      bubble: ['#10b981', '#047857'],
    },
  },
}

export const ACCENT_IDS: AccentId[] = ['blue', 'violet', 'green']

export function isAccentId(value: unknown): value is AccentId {
  return (
    typeof value === 'string' && (ACCENT_IDS as string[]).includes(value)
  )
}
