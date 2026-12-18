import { describe, expect, it } from 'vitest'
import { ERROR_TEXT, friendlyError } from './errorText'

describe('friendlyError', () => {
  it('returns Chinese messages untouched', () => {
    const message = '运行出错：网页版没有产生新回复。'
    expect(friendlyError(new Error(message))).toBe(message)
    expect(friendlyError(message)).toBe(message)
  })

  it('maps raw auth, rate, model, timeout and network failures', () => {
    expect(friendlyError(new Error('401 Unauthorized'))).toBe(ERROR_TEXT.auth)
    expect(friendlyError(new Error('429 Too Many Requests'))).toBe(
      ERROR_TEXT.rate,
    )
    expect(friendlyError(new Error('404 model not found'))).toBe(
      ERROR_TEXT.model,
    )
    expect(friendlyError(new Error('Request timed out'))).toBe(
      ERROR_TEXT.timeout,
    )
    expect(friendlyError(new TypeError('Failed to fetch'))).toBe(
      ERROR_TEXT.network,
    )
  })

  it('falls back to a clipped raw message for unknown errors', () => {
    const long = 'x'.repeat(300)
    const result = friendlyError(new Error(long))
    expect(result.startsWith('模型调用失败：')).toBe(true)
    expect(result.length).toBeLessThan(180)
  })

  it('handles empty and non-Error values', () => {
    expect(friendlyError(null)).toBe(ERROR_TEXT.empty)
    expect(friendlyError('   ')).toBe(ERROR_TEXT.empty)
    expect(friendlyError({ code: 500 })).toBe(ERROR_TEXT.empty)
  })
})
