import type { AgentId } from '../types'
import { allowsKeyless } from './providers/presets'
import { ProviderError } from './providers/types'
import type { ProviderConfig, StreamRequest } from './providers/types'

export type SecretStatus = {
  hasKey: boolean
  hint: string | null
}

type Failure = {
  message?: unknown
  status?: unknown
}

type StreamEvent =
  | { type: 'delta'; text: string }
  | { type: 'usage'; inputTokens?: number; outputTokens?: number }

export type ConnectionTestResult = { ok: boolean; message: string }

function newId(): string {
  const cryptoObject = globalThis.crypto
  if (cryptoObject && typeof cryptoObject.randomUUID === 'function') {
    return cryptoObject.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function toProviderError(error: unknown): ProviderError {
  if (error && typeof error === 'object') {
    const failure = error as Failure
    if (typeof failure.message === 'string') {
      return new ProviderError(
        failure.message,
        typeof failure.status === 'number' ? failure.status : undefined,
      )
    }
  }
  if (error instanceof Error) return new ProviderError(error.message)
  return new ProviderError(String(error))
}

async function tauriCore() {
  return import('@tauri-apps/api/core')
}

export async function secretStatus(provider: string): Promise<SecretStatus> {
  const { invoke } = await tauriCore()
  return invoke<SecretStatus>('secret_status', { provider })
}

export async function saveSecret(
  provider: string,
  key: string,
): Promise<SecretStatus> {
  const { invoke } = await tauriCore()
  return invoke<SecretStatus>('set_secret', { provider, key })
}

export async function removeSecret(provider: string): Promise<void> {
  const { invoke } = await tauriCore()
  await invoke('clear_secret', { provider })
}

export async function streamViaTauri(
  provider: AgentId,
  request: StreamRequest,
): Promise<void> {
  const { invoke, Channel } = await tauriCore()
  const requestId = newId()
  const channel = new Channel<StreamEvent>()

  channel.onmessage = (event) => {
    if (event.type === 'delta') {
      request.handlers.onDelta(event.text)
      return
    }
    if (event.type === 'usage') {
      request.handlers.onUsage?.({
        inputTokens: event.inputTokens,
        outputTokens: event.outputTokens,
      })
    }
  }

  const stop = (): void => {
    void invoke('stop_stream', { requestId }).catch(() => {
      // The stream may already have finished; stopping is best-effort.
    })
  }
  request.signal.addEventListener('abort', stop, { once: true })

  try {
    await invoke('stream_chat', {
      provider: request.config.secretId ?? provider,
      requestId,
      request: {
        model: request.config.model,
        baseUrl: request.config.baseUrl,
        protocol: request.config.protocol ?? 'openai',
        system: request.system,
        messages: request.messages,
        maxTokens: request.maxTokens,
      },
      onEvent: channel,
    })
  } catch (error) {
    if (request.signal.aborted) return
    throw toProviderError(error)
  } finally {
    request.signal.removeEventListener('abort', stop)
  }
}

export async function testConnectionViaTauri(
  provider: string,
  config: ProviderConfig,
): Promise<ConnectionTestResult> {
  const { invoke } = await tauriCore()
  try {
    return await invoke<ConnectionTestResult>('test_connection', {
      provider: config.secretId ?? provider,
      baseUrl: config.baseUrl,
      model: config.model,
      protocol: config.protocol ?? 'openai',
      keyOptional: allowsKeyless(config),
      apiKey: config.apiKey.trim() || null,
    })
  } catch (error) {
    return { ok: false, message: toProviderError(error).message }
  }
}
