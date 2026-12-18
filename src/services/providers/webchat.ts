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

/** Tell the user the free channel failed and switching to API costs money. */
const WEB_FALLBACK_HINT = '网页版失败；如需继续，可在设置中切到该成员的 API 模式重试（会产生 token 费用）。'

function withFallbackHint(message: string): string {
  if (!message) return message
  if (message.includes(WEB_FALLBACK_HINT)) return message
  return `${message} ${WEB_FALLBACK_HINT}`
}

function toWebChatError(error: unknown): ProviderError {
  if (typeof error === 'string') return new ProviderError(withFallbackHint(error))
  if (error && typeof error === 'object') {
    const message = (error as { message?: unknown }).message
    if (typeof message === 'string') {
      return new ProviderError(withFallbackHint(message))
    }
  }
  if (error instanceof Error) {
    return new ProviderError(withFallbackHint(error.message))
  }
  return new ProviderError(withFallbackHint(String(error)))
}

/**
 * Page chrome (disclaimers, "thinking" toggles, "latest reply" buttons) must
 * never be accepted as a model reply. The adapter already strips these, but a
 * second guard here keeps a site redesign from feeding chrome into the
 * roundtable as if it were an answer.
 */
const WEB_NOISE_RE =
  /(?:chatgpt|gemini|claude)\s*(?:可能会出错|can (?:still )?make mistakes)[^。.\n]*[。.]?|请核查重要信息[。.]?|最新一条回复|跳(?:到|至)最新回复|显示思路|隐藏思路|收起思路|思考过程|正在思考|思考|thinking|thought for \d+\s*s/gi

export function isMeaningfulWebReply(text: string): boolean {
  const stripped = text
    .replace(WEB_NOISE_RE, ' ')
    .replace(/[\s\p{P}\p{S}]+/gu, '')
  return stripped.length > 0
}

/**
 * Decide whether a web-chat call should fail.
 *
 * Replies arrive incrementally through `replace` events. The Rust poller can
 * time out while waiting for the site's "generating" flag to clear (common on
 * long roundtable prompts), yet the whole reply may already be in `collected`.
 * In that case a late backend error must NOT discard the reply — otherwise a
 * single member's slow web session aborts the entire roundtable.
 */
export function webChatFailure(
  error: unknown | null,
  collected: string,
  aborted: boolean,
): ProviderError | null {
  if (aborted) return null
  if (isMeaningfulWebReply(collected)) return null
  if (error !== null) return toWebChatError(error)
  return toWebChatError('网页版没有返回内容，请重试。')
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

  let caught: unknown | null = null
  try {
    await invoke('web_chat_ask', {
      provider,
      url,
      requestId,
      prompt: webPromptFrom(request),
      onEvent: channel,
    })
  } catch (error) {
    caught = error
  } finally {
    request.signal.removeEventListener('abort', stop)
  }

  const failure = webChatFailure(caught, previous, request.signal.aborted)
  if (failure) throw failure
}
