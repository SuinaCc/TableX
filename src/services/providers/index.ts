import type { AgentId } from '../../types'
import { isTauriRuntime } from '../platform'
import { streamViaTauri, testConnectionViaTauri } from '../tauriTransport'
import { streamAnthropic } from './anthropic'
import { withProviderGate } from './gate'
import { streamGemini } from './gemini'
import { streamOpenAI } from './openai'
import { allowsKeyless, resolveWebUrl } from './presets'
import {
  ProviderError,
  type Protocol,
  type ProviderConfig,
  type StreamRequest,
} from './types'
import { streamViaWebChat } from './webchat'

export * from './defaults'
export * from './gate'
export * from './presets'
export * from './prompts'
export * from './types'
export * from './webchat'

function protocolOf(config: ProviderConfig): Protocol {
  return config.protocol ?? 'openai'
}

export function isConfigured(config: ProviderConfig | undefined): boolean {
  if (!config) return false
  if (config.mode === 'web') {
    return isTauriRuntime() && Boolean(resolveWebUrl(config))
  }
  if (!config.model.trim() || !config.baseUrl.trim()) return false
  if (allowsKeyless(config)) return true
  return Boolean(config.apiKey.trim() || config.hasKey)
}

export async function streamProvider(
  provider: AgentId,
  request: StreamRequest,
): Promise<void> {
  return withProviderGate(provider, request.signal, async () => {
    if (request.config.mode === 'web') {
      if (!isTauriRuntime()) {
        throw new ProviderError('网页版聊天仅在桌面端可用。')
      }
      const webUrl = resolveWebUrl(request.config)
      if (!webUrl) {
        throw new ProviderError('请先在设置中填写网页版地址。')
      }
      return streamViaWebChat(provider, webUrl, request)
    }
    if (isTauriRuntime()) return streamViaTauri(provider, request)
    const protocol = protocolOf(request.config)
    if (protocol === 'anthropic') return streamAnthropic(request)
    if (protocol === 'gemini') return streamGemini(request)
    return streamOpenAI(request)
  })
}

export type ConnectionTest = { ok: boolean; message: string }

function trimBase(base: string, fallback: string): string {
  return base.trim().replace(/\/+$/, '') || fallback
}

async function readFailure(response: Response): Promise<string> {
  if (response.status === 401 || response.status === 403) {
    return `密钥无效或没有权限（${response.status}）`
  }
  if (response.status === 404) {
    return '模型或接口地址不存在（404），检查模型名与 Base URL'
  }
  const raw = await response.text().catch(() => '')
  try {
    const parsed = JSON.parse(raw) as {
      error?: { message?: string }
      message?: string
    }
    const message = parsed.error?.message ?? parsed.message
    if (message) return message
  } catch {
    // keep raw
  }
  return raw.slice(0, 200) || `请求失败（${response.status}）`
}

export async function testConnection(
  provider: string,
  config: ProviderConfig,
): Promise<ConnectionTest> {
  const keyless = allowsKeyless(config)
  if (!isTauriRuntime() && !config.apiKey.trim() && !keyless) {
    return { ok: false, message: '请先填入 API Key' }
  }
  if (!config.model.trim()) return { ok: false, message: '请先填入模型名' }
  if (!config.baseUrl.trim()) return { ok: false, message: '请先填入 Base URL' }

  if (isTauriRuntime()) {
    const desktop = await testConnectionViaTauri(provider, config)
    return {
      ok: desktop.ok,
      message: desktop.ok ? '连接成功，模型可用' : desktop.message,
    }
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 15000)
  const protocol = protocolOf(config)
  const key = config.apiKey.trim()

  try {
    let response: Response
    if (protocol === 'anthropic') {
      const root = trimBase(config.baseUrl, 'https://api.anthropic.com')
      const base = root.endsWith('/v1') ? root : `${root}/v1`
      response = await fetch(`${base}/models?limit=1`, {
        signal: controller.signal,
        headers: {
          ...(key ? { 'x-api-key': key } : {}),
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
      })
    } else if (protocol === 'openai') {
      const base = trimBase(config.baseUrl, 'https://api.openai.com/v1')
      response = await fetch(`${base}/models`, {
        signal: controller.signal,
        headers: key ? { Authorization: `Bearer ${key}` } : {},
      })
    } else {
      const base = trimBase(
        config.baseUrl,
        'https://generativelanguage.googleapis.com/v1beta',
      )
      response = await fetch(
        `${base}/models${key ? `?key=${encodeURIComponent(key)}` : ''}`,
        { signal: controller.signal },
      )
    }

    if (!response.ok) {
      return { ok: false, message: await readFailure(response) }
    }
    return { ok: true, message: '连接成功，模型可用' }
  } catch (error) {
    if (controller.signal.aborted) {
      return { ok: false, message: '连接超时（15 秒），检查网络或地址' }
    }
    if (error instanceof Error) {
      return { ok: false, message: `无法连接：${error.message}` }
    }
    return { ok: false, message: '无法连接，检查网络或地址' }
  } finally {
    clearTimeout(timer)
  }
}
