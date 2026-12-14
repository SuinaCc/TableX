import { APP_VERSION } from '../version'
import { isTauriRuntime } from './platform'

export type UpdateInfo = {
  current: string
  latest: string
  tag: string
  url: string
  name: string
  publishedAt: string | null
  hasUpdate: boolean
}

function parseVersion(raw: string): number[] {
  return raw
    .trim()
    .replace(/^v/i, '')
    .split(/[.\-+]/)
    .map((part) => Number.parseInt(part, 10))
    .filter((part) => Number.isFinite(part))
}

export function compareVersions(a: string, b: string): number {
  const left = parseVersion(a)
  const right = parseVersion(b)
  const length = Math.max(left.length, right.length)
  for (let index = 0; index < length; index += 1) {
    const x = left[index] ?? 0
    const y = right[index] ?? 0
    if (x !== y) return x > y ? 1 : -1
  }
  return 0
}

type ReleasePayload = {
  tag_name?: unknown
  html_url?: unknown
  name?: unknown
  published_at?: unknown
}

export const UPDATE_REPO = 'SuinaCc/TableX'

/** GitHub latest release; the Rust path avoids browser CORS in the app. */
export async function checkUpdate(repo: string = UPDATE_REPO): Promise<UpdateInfo> {
  const target = repo.trim()
  if (!/^[\w.-]+\/[\w.-]+$/.test(target)) {
    throw new Error('仓库格式应为 owner/repo')
  }
  if (isTauriRuntime()) {
    const { invoke } = await import('@tauri-apps/api/core')
    return invoke<UpdateInfo>('check_update', { repo: target })
  }

  const response = await fetch(
    `https://api.github.com/repos/${target}/releases/latest`,
    {
      headers: {
        Accept: 'application/vnd.github+json',
      },
    },
  )
  if (response.status === 404) throw new Error('没有找到 Release')
  if (!response.ok) {
    throw new Error(`GitHub 请求失败（${response.status}）`)
  }
  const release = (await response.json()) as ReleasePayload
  const tag = typeof release.tag_name === 'string' ? release.tag_name : ''
  if (!tag) throw new Error('Release 缺少版本号')
  const latest = tag.trim().replace(/^v/i, '')
  return {
    current: APP_VERSION,
    latest,
    tag,
    url: typeof release.html_url === 'string' ? release.html_url : '',
    name: typeof release.name === 'string' ? release.name : '',
    publishedAt:
      typeof release.published_at === 'string' ? release.published_at : null,
    hasUpdate: compareVersions(latest, APP_VERSION) > 0,
  }
}

export async function openExternal(url: string): Promise<void> {
  if (isTauriRuntime()) {
    const { invoke } = await import('@tauri-apps/api/core')
    await invoke('open_external', { url })
    return
  }
  window.open(url, '_blank', 'noopener,noreferrer')
}
