import { ProviderError, type StreamRequest } from './types'

export async function streamAnthropic({
  config,
  system,
  messages,
  signal,
  handlers,
  maxTokens = 4096,
}: StreamRequest): Promise<void> {
  const { default: Anthropic } = await import('@anthropic-ai/sdk')
  const client = new Anthropic({
    apiKey: config.apiKey,
    baseURL: config.baseUrl.trim() || undefined,
    dangerouslyAllowBrowser: true,
    maxRetries: 0,
  })

  try {
    const stream = client.messages.stream(
      {
        model: config.model,
        max_tokens: maxTokens,
        system,
        messages: messages.map((turn) => ({
          role: turn.role,
          content: turn.content,
        })),
      },
      { signal },
    )

    stream.on('text', (delta) => handlers.onDelta(delta))

    const finalMessage = await stream.finalMessage()
    handlers.onUsage?.({
      inputTokens: finalMessage.usage.input_tokens,
      outputTokens: finalMessage.usage.output_tokens,
    })
  } catch (error) {
    if (signal.aborted) throw error
    if (error instanceof Anthropic.APIError) {
      const detail =
        typeof error.error === 'object' && error.error && 'message' in error.error
          ? String((error.error as { message?: unknown }).message ?? '')
          : error.message
      throw new ProviderError(detail || `Anthropic 请求失败（${error.status ?? '未知'}）`, error.status)
    }
    if (error instanceof Error) throw new ProviderError(error.message)
    throw new ProviderError('Anthropic 请求失败')
  }
}
