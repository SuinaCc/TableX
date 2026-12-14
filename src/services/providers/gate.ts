import type { AgentId } from '../../types'

/**
 * Each provider gets a single in-flight request. The room, follow-ups and
 * private chats share one API key and one web-chat window per provider, so
 * overlapping calls would interleave their streams.
 */
const queues: Record<AgentId, Promise<void>> = {
  claude: Promise.resolve(),
  gpt: Promise.resolve(),
  gemini: Promise.resolve(),
}

function abortError(): Error {
  const error = new Error('已停止')
  error.name = 'AbortError'
  return error
}

function waitFor(previous: Promise<void>, signal?: AbortSignal): Promise<void> {
  if (!signal) return previous
  if (signal.aborted) return Promise.reject(abortError())
  return new Promise<void>((resolve, reject) => {
    const onAbort = (): void => {
      signal.removeEventListener('abort', onAbort)
      reject(abortError())
    }
    signal.addEventListener('abort', onAbort, { once: true })
    void previous.then(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    })
  })
}

/** Run `task` after every earlier request for the same provider settles. */
export async function withProviderGate<T>(
  provider: AgentId,
  signal: AbortSignal | undefined,
  task: () => Promise<T>,
): Promise<T> {
  const previous = queues[provider]
  let release!: () => void
  const current = new Promise<void>((resolve) => {
    release = resolve
  })
  queues[provider] = current

  try {
    await waitFor(previous, signal)
    if (signal?.aborted) throw abortError()
    return await task()
  } finally {
    release()
  }
}
