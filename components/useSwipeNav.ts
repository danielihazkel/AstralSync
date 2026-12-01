"use client";

import { useEffect, useRef, type RefObject } from "react";
import { swipeVerdict, type SwipeDirection } from "@/lib/swipe";

/** Touches that start on these never count as a tab swipe: they have a
 *  sideways life of their own (a wheel being pinched or panned, a table or
 *  chip row that scrolls, a slider), or are being typed in. */
const BLOCKED = "svg, table, input, textarea, select, [data-noswipe], [role=slider]";

function startsOnSidewaysContent(target: EventTarget | null, boundary: HTMLElement): boolean {
  if (!(target instanceof Element)) return false;
  if (target.closest(BLOCKED)) return true;
  // Anything inside a box that itself scrolls sideways belongs to that box.
  for (let el: Element | null = target; el && el !== boundary; el = el.parentElement) {
    if (el.scrollWidth > el.clientWidth + 1) {
      const overflowX = getComputedStyle(el).overflowX;
      if (overflowX === "auto" || overflowX === "scroll") return true;
    }
  }
  return false;
}

/**
 * Sideways swipes over `ref` call `onSwipe("next" | "prev")` — touch only,
 * one finger only, and only for a deliberate flick (lib/swipe.ts). Vertical
 * scrolling is untouched: the listeners are passive and never prevent
 * anything.
 */
export function useSwipeNav(
  ref: RefObject<HTMLElement | null>,
  onSwipe: (direction: SwipeDirection) => void,
): void {
  const handler = useRef(onSwipe);
  useEffect(() => {
    handler.current = onSwipe;
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let start: { x: number; y: number; at: number } | null = null;

    function onStart(e: TouchEvent) {
      start =
        e.touches.length === 1 && !startsOnSidewaysContent(e.target, el!)
          ? { x: e.touches[0].clientX, y: e.touches[0].clientY, at: e.timeStamp }
          : null;
    }
    function onMove(e: TouchEvent) {
      // A second finger makes it a pinch, not a swipe.
      if (e.touches.length > 1) start = null;
    }
    function onEnd(e: TouchEvent) {
      const from = start;
      start = null;
      if (!from || e.changedTouches.length === 0) return;
      const touch = e.changedTouches[0];
      const rtl = getComputedStyle(el!).direction === "rtl";
      const direction = swipeVerdict(
        { dx: touch.clientX - from.x, dy: touch.clientY - from.y, ms: e.timeStamp - from.at },
        rtl,
      );
      if (direction) handler.current(direction);
    }
    function onCancel() {
      start = null;
    }

    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: true });
    el.addEventListener("touchend", onEnd, { passive: true });
    el.addEventListener("touchcancel", onCancel, { passive: true });
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onCancel);
    };
  }, [ref]);
}
