/**
 * Pure scroll-following logic for the meeting timeline.
 *
 * The React hook wraps these functions; keeping them separate lets the
 * threshold, follow and new-message rules be tested without a DOM.
 */

export const DEFAULT_SCROLL_THRESHOLD = 80

export interface ScrollGeometry {
  scrollTop: number
  scrollHeight: number
  clientHeight: number
}

/** True when the viewport sits within `threshold` px of the bottom. */
export function isAtBottom(
  geometry: ScrollGeometry,
  threshold: number = DEFAULT_SCROLL_THRESHOLD,
): boolean {
  const distance = geometry.scrollHeight - geometry.clientHeight - geometry.scrollTop
  return distance <= threshold
}

/** Follow only when the user is at the bottom and has not paused to read. */
export function shouldFollow(isAtBottom: boolean, userPaused: boolean): boolean {
  return isAtBottom && !userPaused
}

/** A new-message indicator appears when the user is not following and count grew. */
export function newMessageArrived(
  previousCount: number,
  currentCount: number,
  following: boolean,
): boolean {
  return !following && currentCount > previousCount
}

/** Reset follow state after switching rooms or opening another run. */
export function resetScrollState(): { userPaused: boolean; previousCount: number } {
  return { userPaused: false, previousCount: 0 }
}
