import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SCROLL_THRESHOLD,
  isAtBottom,
  newMessageArrived,
  resetScrollState,
  shouldFollow,
} from './scrollFollow'

describe('scroll follow rules', () => {
  it('treats the bottom region within the threshold as at-bottom', () => {
    const geometry = (scrollTop: number, scrollHeight: number, clientHeight: number) => ({
      scrollTop,
      scrollHeight,
      clientHeight,
    })

    expect(isAtBottom(geometry(920, 1000, 100), DEFAULT_SCROLL_THRESHOLD)).toBe(true)
    expect(isAtBottom(geometry(700, 1000, 100), DEFAULT_SCROLL_THRESHOLD)).toBe(false)
  })

  it('follows only at the bottom and not paused', () => {
    expect(shouldFollow(true, false)).toBe(true)
    expect(shouldFollow(true, true)).toBe(false)
    expect(shouldFollow(false, false)).toBe(false)
  })

  it('surfaces a new-message indicator while the user reads history', () => {
    expect(newMessageArrived(3, 4, false)).toBe(true)
    expect(newMessageArrived(3, 4, true)).toBe(false)
    expect(newMessageArrived(4, 4, false)).toBe(false)
  })

  it('provides a fresh reset state', () => {
    expect(resetScrollState()).toEqual({ userPaused: false, previousCount: 0 })
  })
})
