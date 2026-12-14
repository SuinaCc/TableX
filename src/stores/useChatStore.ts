import { create } from 'zustand'
import type { AgentId } from '../types'
import {
  loadStoredChats,
  saveStoredChat,
  type StoredChatMessage,
} from '../services/chatStorage'
import { isTauriRuntime } from '../services/platform'
import {
  isConfigured,
  ProviderError,
  streamProvider,
  systemPromptFor,
  type ChatTurn,
  type TokenUsage,
} from '../services/providers'
import { useProviderStore } from './useProviderStore'
import { useUsageStore } from './useUsageStore'

export type PrivateChatMessage = {
  id: string
  author: 'you' | AgentId
  text: string
  time: string
  status?: 'streaming' | 'error'
  usage?: TokenUsage
}

type Conversations = Record<AgentId, PrivateChatMessage[]>

type SendResult = 'sent' | 'empty' | 'busy' | 'no-key'

type ChatState = {
  conversations: Conversations
  streaming: Record<AgentId, boolean>
  hydrate: () => Promise<void>
  send: (agent: AgentId, text: string) => Promise<SendResult>
  retry: (agent: AgentId) => Promise<void>
  stop: (agent: AgentId) => void
}

const STORAGE_KEY = 'tablex.chats.v1'
const controllers: Partial<Record<AgentId, AbortController>> = {}
let hydrated = !isTauriRuntime()
let hydrationPromise: Promise<void> | null = null

function now(): string {
  return new Date().toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

function uid(): string {
  const cryptoObject = globalThis.crypto
  if (cryptoObject && typeof cryptoObject.randomUUID === 'function') {
    return cryptoObject.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function emptyConversations(): Conversations {
  return { claude: [], gpt: [], gemini: [] }
}

function isMessage(value: unknown): value is PrivateChatMessage {
  if (!value || typeof value !== 'object') return false
  const message = value as Partial<PrivateChatMessage>
  return (
    typeof message.id === 'string' &&
    (message.author === 'you' || message.author === 'claude' || message.author === 'gpt' || message.author === 'gemini') &&
    typeof message.text === 'string' &&
    typeof message.time === 'string'
  )
}

function loadConversations(): Conversations {
  const empty = emptyConversations()
  if (typeof window === 'undefined') return empty
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return empty
    const parsed = JSON.parse(raw) as { conversations?: Partial<Record<AgentId, unknown>> }
    const stored = parsed.conversations
    if (!stored) return empty
    const next = emptyConversations()
    for (const agent of Object.keys(next) as AgentId[]) {
      const messages = Array.isArray(stored[agent]) ? stored[agent] : []
      next[agent] = messages
        .filter(isMessage)
        .map((message) => ({ ...message, status: undefined }))
    }
    return next
  } catch {
    return empty
  }
}

function compactMessages(messages: PrivateChatMessage[]): StoredChatMessage[] {
  return messages
    .filter((message) => message.status !== 'streaming')
    .map((message) => ({
      ...message,
      status: message.status === 'error' ? 'error' : undefined,
    }))
}

function toPrivateMessage(message: StoredChatMessage): PrivateChatMessage | null {
  if (!isMessage(message)) return null
  return {
    id: message.id,
    author: message.author,
    text: message.text,
    time: message.time,
    status: message.status === 'error' ? 'error' : undefined,
    usage: message.usage,
  }
}

function compactConversations(conversations: Conversations): Conversations {
  const compact = {} as Conversations
  for (const agent of Object.keys(conversations) as AgentId[]) {
    compact[agent] = conversations[agent]
      .filter((message) => message.status !== 'streaming')
      .map((message) => ({
        ...message,
        status: message.status === 'error' ? 'error' : undefined,
      }))
  }
  return compact
}

/** Chats written by the browser build before SQLite existed. */
function legacyStoredChats(): Partial<Record<AgentId, PrivateChatMessage[]>> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as {
      conversations?: Partial<Record<AgentId, unknown>>
    }
    const stored = parsed.conversations
    if (!stored) return {}
    const result: Partial<Record<AgentId, PrivateChatMessage[]>> = {}
    for (const agent of ['claude', 'gpt', 'gemini'] as AgentId[]) {
      const messages = stored[agent]
      if (!Array.isArray(messages)) continue
      const valid = messages
        .filter(isMessage)
        .map((message) => ({
          ...message,
          status: message.status === 'error' ? ('error' as const) : undefined,
        }))
      if (valid.length) result[agent] = valid
    }
    return result
  } catch {
    return {}
  }
}

function persist(agent: AgentId, conversations: Conversations): void {
  if (typeof window === 'undefined') return
  if (isTauriRuntime()) {
    if (!hydrated) return
    void saveStoredChat(agent, compactMessages(conversations[agent])).catch(() => {
      // Storage is best-effort; the conversation still lives in memory.
    })
    return
  }
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ conversations: compactConversations(conversations) }),
    )
  } catch {
    // Storage is best-effort; the conversation still lives in memory.
  }
}

function patchMessage(
  conversations: Conversations,
  agent: AgentId,
  messageId: string,
  patch: Partial<PrivateChatMessage>,
): Conversations {
  return {
    ...conversations,
    [agent]: conversations[agent].map((message) =>
      message.id === messageId ? { ...message, ...patch } : message,
    ),
  }
}

function removeMessage(
  conversations: Conversations,
  agent: AgentId,
  messageId: string,
): Conversations {
  return {
    ...conversations,
    [agent]: conversations[agent].filter((message) => message.id !== messageId),
  }
}

function buildHistory(messages: PrivateChatMessage[], nextUserText: string): ChatTurn[] {
  const turns: ChatTurn[] = messages
    .filter((message) => message.status !== 'error' && message.text.trim())
    .map<ChatTurn>((message) => ({
      role: message.author === 'you' ? 'user' : 'assistant',
      content: message.text,
    }))
    .slice(-24)

  while (turns.length && turns[0].role === 'assistant') turns.shift()
  turns.push({ role: 'user', content: nextUserText })
  return turns
}

function networkMessage(message: string): string | null {
  if (
    /Connection to .* failed|Failed to fetch|fetch failed|NetworkError|Load failed/i.test(
      message,
    )
  ) {
    return '无法连接模型服务。检查网络、Base URL 或浏览器跨域限制。'
  }
  return null
}

function friendlyError(error: unknown): string {
  if (error instanceof ProviderError) {
    if (error.status === 401 || error.status === 403) {
      return `API Key 无效或没有权限（${error.status}）。请在设置里重新检查。`
    }
    if (error.status === 429) {
      return '请求被限流（429）。检查额度，或稍后再试。'
    }
    if (error.status && error.status >= 500) {
      return `模型服务暂时不可用（${error.status}）。稍后重试。`
    }
    const network = networkMessage(error.message)
    if (network) return network
    return error.message || '请求失败，请稍后重试。'
  }
  if (error instanceof TypeError) {
    return '网络连接失败。检查网络、Base URL 或浏览器跨域限制。'
  }
  if (error instanceof Error) return networkMessage(error.message) ?? error.message
  return '请求失败，请稍后重试。'
}

const initialStreaming: Record<AgentId, boolean> = {
  claude: false,
  gpt: false,
  gemini: false,
}

export const useChatStore = create<ChatState>((set, get) => ({
  conversations: loadConversations(),
  streaming: { ...initialStreaming },

  hydrate: async () => {
    if (!isTauriRuntime() || hydrated) return
    if (hydrationPromise) return hydrationPromise

    hydrationPromise = (async () => {
      const legacy = legacyStoredChats()
      try {
        const disk = await loadStoredChats()
        const next = { ...get().conversations }
        for (const agent of Object.keys(next) as AgentId[]) {
          const stored = disk[agent]
          const valid = Array.isArray(stored)
            ? stored
                .map(toPrivateMessage)
                .filter((message): message is PrivateChatMessage => message !== null)
            : []
          if (valid.length) {
            next[agent] = valid
            continue
          }
          const legacyMessages = legacy[agent]
          if (legacyMessages?.length) {
            next[agent] = legacyMessages
            void saveStoredChat(agent, compactMessages(legacyMessages)).catch(() => {
              // The next persist will retry the migration.
            })
          }
        }
        set({ conversations: next })
        try {
          localStorage.removeItem(STORAGE_KEY)
        } catch {
          // Storage may be unavailable; SQLite is now the source of truth.
        }
      } catch {
        // Keep the in-memory conversations if SQLite cannot be reached.
      } finally {
        hydrated = true
      }
    })()

    return hydrationPromise
  },

  send: async (agent, rawText) => {
    const text = rawText.trim()
    if (!text) return 'empty'
    if (get().streaming[agent]) return 'busy'
    if (!hydrated) await get().hydrate()

    const config = useProviderStore.getState().configs[agent]
    if (!isConfigured(config)) return 'no-key'

    const before = get().conversations[agent]
    const userMessage: PrivateChatMessage = {
      id: uid(),
      author: 'you',
      text,
      time: now(),
    }
    const assistantId = uid()
    const assistantMessage: PrivateChatMessage = {
      id: assistantId,
      author: agent,
      text: '',
      time: now(),
      status: 'streaming',
    }

    const history = buildHistory(before, text)
    const controller = new AbortController()
    controllers[agent] = controller

    let firstToken = false
    let timedOut = false
    const watchdog = setTimeout(
      () => {
        if (firstToken) return
        timedOut = true
        controller.abort()
      },
      config.mode === 'web' ? 90_000 : 60_000,
    )
    const markFirst = (): void => {
      if (firstToken) return
      firstToken = true
      clearTimeout(watchdog)
    }

    set((state) => ({
      conversations: {
        ...state.conversations,
        [agent]: [...state.conversations[agent], userMessage, assistantMessage],
      },
      streaming: { ...state.streaming, [agent]: true },
    }))
    persist(agent, get().conversations)

    let pendingText = ''
    let frame: number | undefined
    let latestUsage: TokenUsage | undefined

    const flush = (): void => {
      frame = undefined
      if (!pendingText) return
      const chunk = pendingText
      pendingText = ''
      set((state) => ({
        conversations: patchMessage(state.conversations, agent, assistantId, {
          text: (state.conversations[agent].find((message) => message.id === assistantId)?.text ?? '') + chunk,
        }),
      }))
    }

    const schedule = (): void => {
      if (frame !== undefined) return
      if (typeof window === 'undefined') {
        flush()
        return
      }
      frame = window.requestAnimationFrame(flush)
    }

    try {
      await streamProvider(agent, {
        config,
        system: systemPromptFor(agent),
        messages: history,
        signal: controller.signal,
        handlers: {
          onDelta: (delta) => {
            markFirst()
            pendingText += delta
            schedule()
          },
          onReplace: (text) => {
            markFirst()
            set((state) => ({
              conversations: patchMessage(
                state.conversations,
                agent,
                assistantId,
                { text },
              ),
            }))
          },
          onUsage: (usage) => {
            latestUsage = usage
            set((state) => ({
              conversations: patchMessage(state.conversations, agent, assistantId, { usage }),
            }))
          },
        },
      })

      if (frame !== undefined && typeof window !== 'undefined') {
        window.cancelAnimationFrame(frame)
        frame = undefined
      }
      flush()

      const current = get().conversations[agent].find(
        (message) => message.id === assistantId,
      )
      if (!current?.text.trim()) {
        set((state) => ({
          conversations: patchMessage(state.conversations, agent, assistantId, {
            status: 'error',
            text: timedOut
              ? '等待模型响应超时，请重试。'
              : '模型没有返回内容，请重试。',
          }),
        }))
      } else {
        set((state) => ({
          conversations: patchMessage(state.conversations, agent, assistantId, {
            status: timedOut ? 'error' : undefined,
          }),
        }))
      }
    } catch (error) {
      if (frame !== undefined && typeof window !== 'undefined') {
        window.cancelAnimationFrame(frame)
        frame = undefined
      }
      flush()

      if (controller.signal.aborted) {
        if (timedOut) {
          set((state) => {
            const current = state.conversations[agent].find(
              (message) => message.id === assistantId,
            )
            return {
              conversations: patchMessage(
                state.conversations,
                agent,
                assistantId,
                {
                  status: 'error',
                  text:
                    current?.text.trim() ||
                    '等待模型响应超时，请重试。',
                },
              ),
            }
          })
        } else {
          set((state) => {
            const current = state.conversations[agent].find(
              (message) => message.id === assistantId,
            )
            const conversations = current?.text.trim()
              ? patchMessage(state.conversations, agent, assistantId, {
                  status: undefined,
                })
              : removeMessage(state.conversations, agent, assistantId)
            return { conversations }
          })
        }
      } else {
        set((state) => ({
          conversations: patchMessage(state.conversations, agent, assistantId, {
            status: 'error',
            text: friendlyError(error),
          }),
        }))
      }
    } finally {
      clearTimeout(watchdog)
      delete controllers[agent]
      set((state) => ({ streaming: { ...state.streaming, [agent]: false } }))
      persist(agent, get().conversations)

      if (
        latestUsage &&
        ((latestUsage.inputTokens ?? 0) > 0 ||
          (latestUsage.outputTokens ?? 0) > 0)
      ) {
        void useUsageStore.getState().record({
          agent,
          model: config.model,
          inputTokens: latestUsage.inputTokens ?? 0,
          outputTokens: latestUsage.outputTokens ?? 0,
          source: 'private',
        })
      }
    }

    return 'sent'
  },

  retry: async (agent) => {
    if (get().streaming[agent]) return
    if (!hydrated) await get().hydrate()
    const conversations = get().conversations
    const messages = conversations[agent]
    let lastUser = -1
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      if (messages[index].author === 'you') {
        lastUser = index
        break
      }
    }
    if (lastUser < 0) return

    const tail = messages.slice(lastUser + 1)
    const answered = tail.some(
      (message) =>
        message.author !== 'you' &&
        message.status !== 'error' &&
        message.text.trim(),
    )
    if (answered) return

    const text = messages[lastUser].text
    set({
      conversations: {
        ...conversations,
        [agent]: messages.slice(0, lastUser),
      },
    })
    persist(agent, get().conversations)
    await get().send(agent, text)
  },

  stop: (agent) => {
    controllers[agent]?.abort()
  },
}))
