"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useT } from "@/components/i18n/useT";
import { useBackDismiss } from "@/components/mobile/useBackDismiss";
import {
  IDENTITY,
  distance,
  isZoomed,
  midpoint,
  panBy,
  pinchTo,
  toggleZoom,
  type Point,
  type ZoomView,
} from "@/lib/pinchZoom";
import styles from "./chart.module.css";

/** Two taps this close in time and space are a double tap. */
const DOUBLE_TAP_MS = 300;
const DOUBLE_TAP_SLOP = 30;
/** A finger that travelled further than this was not tapping. */
const TAP_SLOP = 10;

type Gesture =
  | { kind: "pinch"; view: ZoomView; mid: Point; dist: number }
  | { kind: "pan"; view: ZoomView; at: Point }
  | { kind: "tap"; at: Point; time: number };

/**
 * Makes its child zoomable by touch: pinch to zoom up to 4×, drag to pan
 * while zoomed, double-tap to zoom in and out. Built for the chart wheel,
 * whose glyphs and degree labels are too small to read on a phone.
 *
 * At rest it stays out of the way — one finger scrolls the page as usual
 * (`touch-action: pan-y`) and taps reach the wheel's planets and aspects
 * untouched. Only while zoomed does the frame claim one-finger drags. The
 * Android Back button, and a visible button, return to the whole wheel.
 * Mouse and keyboard users are unaffected (the wheel's table view is the
 * accessible alternative to squinting).
 */
export default function PinchZoom({ children }: { children: ReactNode }) {
  const t = useT();
  const frame = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<ZoomView>(IDENTITY);
  // The touch handlers are bound once; they read and write the view here.
  const live = useRef<ZoomView>(IDENTITY);
  const apply = useCallback((next: ZoomView) => {
    live.current = next;
    setView(next);
  }, []);
  const reset = useCallback(() => apply(IDENTITY), [apply]);
  const zoomed = isZoomed(view);
  useBackDismiss(zoomed, reset);

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    let gesture: Gesture | null = null;
    let lastTap: { at: Point; time: number } | null = null;

    const size = () => ({ width: el.clientWidth, height: el.clientHeight });
    const point = (touch: Touch): Point => {
      const rect = el.getBoundingClientRect();
      return { x: touch.clientX - rect.left, y: touch.clientY - rect.top };
    };

    function onStart(e: TouchEvent) {
      if (e.touches.length === 2) {
        const a = point(e.touches[0]);
        const b = point(e.touches[1]);
        gesture = { kind: "pinch", view: live.current, mid: midpoint(a, b), dist: distance(a, b) };
      } else if (e.touches.length === 1) {
        const at = point(e.touches[0]);
        gesture = isZoomed(live.current)
          ? { kind: "pan", view: live.current, at }
          : { kind: "tap", at, time: e.timeStamp };
      } else {
        gesture = null;
      }
    }

    function onMove(e: TouchEvent) {
      if (!gesture) return;
      if (gesture.kind === "pinch" && e.touches.length === 2) {
        // Ours, not the page's: no scroll, no browser zoom.
        e.preventDefault();
        const a = point(e.touches[0]);
        const b = point(e.touches[1]);
        apply(
          pinchTo(gesture.view, gesture.mid, gesture.dist, midpoint(a, b), distance(a, b), size()),
        );
      } else if (gesture.kind === "pan" && e.touches.length === 1) {
        e.preventDefault();
        const at = point(e.touches[0]);
        apply(panBy(gesture.view, at.x - gesture.at.x, at.y - gesture.at.y, size()));
      }
    }

    function onEnd(e: TouchEvent) {
      const ended = gesture;
      if (e.touches.length > 0) {
        // One finger of a pinch lifted: carry on as a pan from here.
        gesture = isZoomed(live.current)
          ? { kind: "pan", view: live.current, at: point(e.touches[0]) }
          : null;
        lastTap = null;
        return;
      }
      gesture = null;
      if (!ended || e.changedTouches.length === 0) return;
      const at = point(e.changedTouches[0]);
      const start = ended.kind === "pinch" ? null : ended.at;
      const wasTap = start !== null && distance(start, at) < TAP_SLOP;
      if (!wasTap) {
        lastTap = null;
        return;
      }
      if (
        lastTap &&
        e.timeStamp - lastTap.time < DOUBLE_TAP_MS &&
        distance(lastTap.at, at) < DOUBLE_TAP_SLOP
      ) {
        lastTap = null;
        apply(toggleZoom(live.current, at, size()));
      } else {
        lastTap = { at, time: e.timeStamp };
      }
    }

    function onCancel() {
      gesture = null;
    }

    el.addEventListener("touchstart", onStart, { passive: true });
    // Not passive: a pinch or a pan has to be able to stop the page scrolling.
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd, { passive: true });
    el.addEventListener("touchcancel", onCancel, { passive: true });
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onCancel);
    };
  }, [apply]);

  return (
    <div ref={frame} className={styles.zoomFrame} data-zoomed={zoomed || undefined} data-noswipe>
      <div
        className={styles.zoomContent}
        style={
          zoomed
            ? { transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }
            : undefined
        }
      >
        {children}
      </div>
      {zoomed && (
        <button type="button" className={styles.zoomReset} onClick={reset}>
          {t("Whole wheel")}
        </button>
      )}
    </div>
  );
}
