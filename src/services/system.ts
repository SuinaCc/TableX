import { isTauriRuntime } from './platform'

export async function autostartStatus(): Promise<boolean> {
  if (!isTauriRuntime()) return false
  const { invoke } = await import('@tauri-apps/api/core')
  return invoke<boolean>('autostart_status')
}

export async function setAutostart(enabled: boolean): Promise<boolean> {
  if (!isTauriRuntime()) return enabled
  const { invoke } = await import('@tauri-apps/api/core')
  return invoke<boolean>('set_autostart', { enabled })
}
