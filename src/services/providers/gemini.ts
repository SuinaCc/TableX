import { parseSseData } from './openai'
import { ProviderError, type StreamRequest } from './types'

type GeminiChunk = {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> }
    finishReason?: string
  }>
  usageMetadata?: {
    promptTokenCount?: number
    candidatesTokenCount?: number
  }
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

export async function streamGemini({
  config,
  system,
  messages,
  signal,
  handlers,
  maxTokens = 4096,
}: StreamRequest): Promise<void> {
  const base =
    config.baseUrl.trim().replace(/\/+$/, '') ||
    'https://generativelanguage.googleapis.com/v1beta'
  const model = encodeURIComponent(config.model.replace(/^models\//, ''))
  const url = `${base}/models/${model}:streamGenerateContent?alt=sse&key=${encodeURIComponent(config.apiKey)}`

  const response = await fetch(url, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: messages.map((turn) => ({
        role: turn.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: turn.content }],
      })),
      generationConfig: { maxOutputTokens: maxTokens },
    }),
  }).catch((error: unknown) => {
    if (signal.aborted) throw error
    throw new ProviderError('无法连接 Gemini，检查网络或 Base URL')
  })

  if (!response.ok) {
    throw new ProviderError(await readError(response), response.status)
  }
  if (!response.body) {
    throw new ProviderError('Gemini 返回了空响应体')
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
        let chunk: GeminiChunk
        try {
          chunk = JSON.parse(data) as GeminiChunk
        } catch {
          continue
        }
        const parts = chunk.candidates?.[0]?.content?.parts ?? []
        for (const part of parts) {
          if (part.text) handlers.onDelta(part.text)
        }
        if (chunk.usageMetadata) {
          handlers.onUsage?.({
            inputTokens: chunk.usageMetadata.promptTokenCount,
            outputTokens: chunk.usageMetadata.candidatesTokenCount,
          })
        }
      }
    }
  } finally {
    reader.releaseLock()
  }
}
