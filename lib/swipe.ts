/**
 * Swiping between a profile's tabs on a phone — the pure half. The hook
 * (components/useSwipeNav.ts) measures a finger's travel; this decides
 * whether that was a deliberate sideways swipe and which way it points.
 *
 * Deliberately strict, because the page scrolls vertically under the same
 * finger: the travel must be mostly horizontal, long enough to be meant,
 * and quick. Anything else is a scroll, a tap or a drag, and does nothing.
 */

export type SwipeDirection = "next" | "prev";

/** Sideways travel that counts, in CSS pixels. */
export const SWIPE_MIN_DISTANCE = 64;
/** The travel must be this many times longer sideways than vertically. */
export const SWIPE_AXIS_RATIO = 2;
/** A slower drag is not a swipe. */
export const SWIPE_MAX_MS = 600;

/**
 * One finished touch → a direction, or null. In a left-to-right layout the
 * next tab lies to the right, so pushing the content left (dx < 0) asks for
 * it; right-to-left mirrors that.
 */
export function swipeVerdict(
  travel: { dx: number; dy: number; ms: number },
  rtl: boolean,
): SwipeDirection | null {
  const { dx, dy, ms } = travel;
  if (ms > SWIPE_MAX_MS) return null;
  if (Math.abs(dx) < SWIPE_MIN_DISTANCE) return null;
  if (Math.abs(dx) < SWIPE_AXIS_RATIO * Math.abs(dy)) return null;
  const towardsEnd = rtl ? dx > 0 : dx < 0;
  return towardsEnd ? "next" : "prev";
}

/** The item a swipe lands on; null at either end (no wrap-around — the
 *  first and last tabs are real edges). */
export function swipeTarget<T>(items: readonly T[], current: T, direction: SwipeDirection): T | null {
  const i = items.indexOf(current);
  if (i === -1) return null;
  const j = direction === "next" ? i + 1 : i - 1;
  return j >= 0 && j < items.length ? items[j] : null;
}
