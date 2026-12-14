import type { AgentId } from '../types'
import { isTauriRuntime } from './platform'
import type { TokenUsage } from './providers/types'

export type StoredChatMessage = {
  id: string
  author: string
  text: string
  time: string
  status?: 'error'
  usage?: TokenUsage
}

async function tauriCore() {
  return import('@tauri-apps/api/core')
}

export async function loadStoredChats(): Promise<
  Partial<Record<AgentId, StoredChatMessage[]>>
> {
  if (!isTauriRuntime()) return {}
  const { invoke } = await tauriCore()
  return invoke<Partial<Record<AgentId, StoredChatMessage[]>>>('load_chats')
}

export async function saveStoredChat(
  agent: AgentId,
  messages: StoredChatMessage[],
): Promise<void> {
  if (!isTauriRuntime()) return
  const { invoke } = await tauriCore()
  await invoke('save_chat', { agent, messages })
}
