import { ProviderError, type StreamRequest } from './types'

type OpenAIChunk = {
  choices?: Array<{ delta?: { content?: string | null } }>
  usage?: { prompt_tokens?: number; completion_tokens?: number } | null
}

async function readError(response: Response): Promise<string> {
  const raw = await response.text().catch(() => '')
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string } }
    if (parsed.error?.message) return parsed.error.message
  } catch {
    // keep raw text
  }
  return raw.slice(0, 300) || `HTTP ${response.status}`
}

export function parseSseData(line: string): string | null {
  if (!line.startsWith('data:')) return null
  return line.slice(5).trim()
}

export async function streamOpenAI({
  config,
  system,
  messages,
  signal,
  handlers,
  maxTokens = 4096,
}: StreamRequest): Promise<void> {
  const base = config.baseUrl.trim().replace(/\/+$/, '') || 'https://api.openai.com/v1'
  const response = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      stream: true,
      stream_options: { include_usage: true },
      max_completion_tokens: maxTokens,
      messages: [{ role: 'system', content: system }, ...messages],
    }),
  }).catch((error: unknown) => {
    if (signal.aborted) throw error
    throw new ProviderError('无法连接 OpenAI，检查网络或 Base URL')
  })

  if (!response.ok) {
    throw new ProviderError(await readError(response), response.status)
  }
  if (!response.body) {
    throw new ProviderError('OpenAI 返回了空响应体')
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })

      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''

      for (const line of lines) {
        const data = parseSseData(line.trim())
        if (!data || data === '[DONE]') continue
        let chunk: OpenAIChunk
        try {
          chunk = JSON.parse(data) as OpenAIChunk
        } catch {
          continue
        }
        const delta = chunk.choices?.[0]?.delta?.content
        if (delta) handlers.onDelta(delta)
        if (chunk.usage) {
          handlers.onUsage?.({
            inputTokens: chunk.usage.prompt_tokens,
            outputTokens: chunk.usage.completion_tokens,
          })
        }
      }
    }
  } finally {
    reader.releaseLock()
  }
}
