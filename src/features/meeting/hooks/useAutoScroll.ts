import { useCallback, useEffect, useRef, useState } from 'react'
import {
  DEFAULT_SCROLL_THRESHOLD,
  isAtBottom,
  newMessageArrived,
  shouldFollow,
} from '../utils/scrollFollow'

export interface UseAutoScrollOptions {
  /** Distance from bottom (px) still considered "following". */
  threshold?: number
  messageCount: number
  typingCount?: number
  /** Room/run identity; changing it resets follow state and positions the view fresh. */
  scopeKey?: string
}

export interface UseAutoScrollResult {
  containerRef: React.RefObject<HTMLDivElement | null>
  isAtBottom: boolean
  hasNewMessages: boolean
  scrollToBottom: () => void
}

/**
 * Timeline auto-scroll. The view follows only when the user is at the bottom;
 * scrolling up pauses following and raises a new-message indicator. Stream
 * token text updates do not change message count, so they do not force scroll.
 */
export function useAutoScroll(options: UseAutoScrollOptions): UseAutoScrollResult {
  const { threshold = DEFAULT_SCROLL_THRESHOLD, messageCount, typingCount = 0, scopeKey } = options

  const containerRef = useRef<HTMLDivElement | null>(null)
  const [atBottom, setAtBottom] = useState(true)
  const [hasNewMessages, setHasNewMessages] = useState(false)
  const pausedRef = useRef(false)
  const previousCountRef = useRef(messageCount)

  const scrollToBottom = useCallback(() => {
    const element = containerRef.current
    if (!element) return
    element.scrollTop = element.scrollHeight
    pausedRef.current = false
    setAtBottom(true)
    setHasNewMessages(false)
  }, [])

  // Reset follow state when the room or run changes.
  useEffect(() => {
    pausedRef.current = false
    previousCountRef.current = messageCount
    setAtBottom(true)
    setHasNewMessages(false)
    // messageCount intentionally excluded: scope change owns the reset.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopeKey])

  // Track user scroll position; scrolling up pauses, returning to bottom resumes.
  useEffect(() => {
    const element = containerRef.current
    if (!element) return

    const onScroll = () => {
      const bottom = isAtBottom(
        {
          scrollTop: element.scrollTop,
          scrollHeight: element.scrollHeight,
          clientHeight: element.clientHeight,
        },
        threshold,
      )
      setAtBottom(bottom)
      if (bottom) {
        pausedRef.current = false
        setHasNewMessages(false)
      } else {
        pausedRef.current = true
      }
    }

    element.addEventListener('scroll', onScroll, { passive: true })
    return () => element.removeEventListener('scroll', onScroll)
  }, [threshold])

  // Follow on count changes only while following; otherwise show the indicator.
  useEffect(() => {
    const following = shouldFollow(atBottom, pausedRef.current)
    if (newMessageArrived(previousCountRef.current, messageCount, following)) {
      setHasNewMessages(true)
    }
    previousCountRef.current = messageCount
    if (following) scrollToBottom()
  }, [messageCount, typingCount, atBottom, scrollToBottom])

  return { containerRef, isAtBottom: atBottom, hasNewMessages, scrollToBottom }
}
