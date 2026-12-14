import { describe, expect, it } from 'vitest'
import { withProviderGate } from './gate'

const tick = (): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, 0))

describe('withProviderGate', () => {
  it('runs requests for the same provider one at a time', async () => {
    const order: string[] = []
    let releaseFirst!: () => void
    const first = withProviderGate('claude', undefined, async () => {
      order.push('first:start')
      await new Promise<void>((resolve) => {
        releaseFirst = resolve
      })
      order.push('first:end')
    })
    const second = withProviderGate('claude', undefined, async () => {
      order.push('second')
    })

    await tick()
    expect(order).toEqual(['first:start'])

    releaseFirst()
    await Promise.all([first, second])
    expect(order).toEqual(['first:start', 'first:end', 'second'])
  })

  it('does not block requests for other providers', async () => {
    const order: string[] = []
    let releaseClaude!: () => void
    const claude = withProviderGate('claude', undefined, async () => {
      await new Promise<void>((resolve) => {
        releaseClaude = resolve
      })
      order.push('claude')
    })
    const gpt = withProviderGate('gpt', undefined, async () => {
      order.push('gpt')
    })

    await gpt
    expect(order).toEqual(['gpt'])
    releaseClaude()
    await claude
  })

  it('rejects queued work when its signal aborts while waiting', async () => {
    let releaseFirst!: () => void
    const first = withProviderGate('gemini', undefined, async () => {
      await new Promise<void>((resolve) => {
        releaseFirst = resolve
      })
    })

    const controller = new AbortController()
    const queued = withProviderGate('gemini', controller.signal, async () => {
      throw new Error('should not run')
    })
    controller.abort()
    await expect(queued).rejects.toMatchObject({ name: 'AbortError' })

    releaseFirst()
    await first
  })

  it('releases the queue when a task throws', async () => {
    await expect(
      withProviderGate('gpt', undefined, async () => {
        throw new Error('boom')
      }),
    ).rejects.toThrow('boom')

    await expect(
      withProviderGate('gpt', undefined, async () => 'ok'),
    ).resolves.toBe('ok')
  })
})
