import { ProviderError, type StreamRequest } from './types'

type WebChatEvent = {
  type: 'replace' | 'status'
  text?: string
  message?: string
}

export type WebChatStatus = {
  open: boolean
  url: string | null
}

export type WebChatProbe = {
  open: boolean
  ready: boolean
  composer: boolean
  generating: boolean
  url: string | null
  title: string | null
  hint: string
}

function newId(): string {
  const cryptoObject = globalThis.crypto
  if (cryptoObject && typeof cryptoObject.randomUUID === 'function') {
    return cryptoObject.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

async function tauriCore() {
  return import('@tauri-apps/api/core')
}

/** Open (or show) the logged-in web window for a member. */
export async function openWebChatWindow(
  provider: string,
  url: string,
  title?: string,
): Promise<void> {
  const { invoke } = await tauriCore()
  await invoke('open_web_chat', { provider, url, title })
}

export async function closeWebChatWindow(provider: string): Promise<void> {
  const { invoke } = await tauriCore()
  await invoke('close_web_chat', { provider })
}

export async function webChatStatus(provider: string): Promise<WebChatStatus> {
  const { invoke } = await tauriCore()
  return invoke<WebChatStatus>('web_chat_status', { provider })
}

/** Check the open web window for a usable composer (selector health). */
export async function probeWebChat(provider: string): Promise<WebChatProbe> {
  const { invoke } = await tauriCore()
  return invoke<WebChatProbe>('web_chat_probe', { provider })
}

function toWebChatError(error: unknown): ProviderError {
  if (typeof error === 'string') return new ProviderError(error)
  if (error && typeof error === 'object') {
    const message = (error as { message?: unknown }).message
    if (typeof message === 'string') return new ProviderError(message)
  }
  if (error instanceof Error) return new ProviderError(error.message)
  return new ProviderError(String(error))
}

/** The web page keeps its own thread, so we send the relevant context each turn. */
export function webPromptFrom(request: StreamRequest): string {
  const parts: string[] = []
  const system = request.system.trim()
  if (system) parts.push(system)
  parts.push('--- 对话 ---')
  for (const turn of request.messages) {
    parts.push(`${turn.role === 'user' ? '用户' : '助手'}：${turn.content}`)
  }
  parts.push('--- 请只回复最后一条用户消息的正文。')
  return parts.join('\n\n')
}

export async function streamViaWebChat(
  provider: string,
  url: string,
  request: StreamRequest,
): Promise<void> {
  const { invoke, Channel } = await tauriCore()
  const requestId = newId()
  const channel = new Channel<WebChatEvent>()
  let previous = ''

  channel.onmessage = (event) => {
    if (event.type !== 'replace' || typeof event.text !== 'string') return
    const next = event.text
    if (next === previous) return
    if (request.handlers.onReplace) {
      request.handlers.onReplace(next)
    } else if (next.startsWith(previous)) {
      const delta = next.slice(previous.length)
      if (delta) request.handlers.onDelta(delta)
    } else {
      request.handlers.onDelta(next)
    }
    previous = next
  }

  const stop = (): void => {
    void invoke('stop_web_chat', { requestId }).catch(() => {
      // The request may already be finished; stopping is best-effort.
    })
  }
  request.signal.addEventListener('abort', stop, { once: true })

  try {
    await invoke('web_chat_ask', {
      provider,
      url,
      requestId,
      prompt: webPromptFrom(request),
      onEvent: channel,
    })
    if (request.signal.aborted) return
    if (!previous.trim()) {
      throw new ProviderError('网页版没有返回内容，请重试。')
    }
  } catch (error) {
    if (request.signal.aborted) return
    throw toWebChatError(error)
  } finally {
    request.signal.removeEventListener('abort', stop)
  }
}
