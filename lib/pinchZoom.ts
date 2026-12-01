/**
 * Pinch-zoom and pan for the chart wheel — the pure half. The component
 * (components/chart/PinchZoom.tsx) feeds finger positions in; this returns
 * the transform to draw.
 *
 * A view is `translate(x, y) scale(scale)` with the origin at the frame's
 * top-left corner, so a content point c shows at c × scale + (x, y). All
 * points are in frame pixels (measured from that corner).
 */

export interface ZoomView {
  scale: number;
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

export const IDENTITY: ZoomView = { scale: 1, x: 0, y: 0 };
export const MAX_SCALE = 4;
/** What a double tap zooms to. */
export const DOUBLE_TAP_SCALE = 2;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function isZoomed(view: ZoomView): boolean {
  return view.scale > 1.001;
}

/**
 * Keep a view legal: scale between 1 and MAX_SCALE, and the content always
 * covering the frame — no dragging the wheel off to leave a blank edge.
 */
export function clampView(view: ZoomView, frame: Size): ZoomView {
  const scale = clamp(view.scale, 1, MAX_SCALE);
  if (scale === 1) return IDENTITY;
  return {
    scale,
    x: clamp(view.x, frame.width * (1 - scale), 0),
    y: clamp(view.y, frame.height * (1 - scale), 0),
  };
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/**
 * Two fingers moved: scale by how far apart they now are, and keep the
 * content point that was under their midpoint under their midpoint — so
 * the wheel grows from between the fingers and follows them.
 */
export function pinchTo(
  start: ZoomView,
  startMid: Point,
  startDistance: number,
  mid: Point,
  dist: number,
  frame: Size,
): ZoomView {
  if (startDistance <= 0) return clampView(start, frame);
  const scale = clamp(start.scale * (dist / startDistance), 1, MAX_SCALE);
  const cx = (startMid.x - start.x) / start.scale;
  const cy = (startMid.y - start.y) / start.scale;
  return clampView({ scale, x: mid.x - cx * scale, y: mid.y - cy * scale }, frame);
}

/** One finger dragged a zoomed wheel. */
export function panBy(start: ZoomView, dx: number, dy: number, frame: Size): ZoomView {
  return clampView({ scale: start.scale, x: start.x + dx, y: start.y + dy }, frame);
}

/** Zoom to `scale` keeping `point` where it is (double tap). */
export function zoomAt(view: ZoomView, point: Point, scale: number, frame: Size): ZoomView {
  const cx = (point.x - view.x) / view.scale;
  const cy = (point.y - view.y) / view.scale;
  return clampView({ scale, x: point.x - cx * scale, y: point.y - cy * scale }, frame);
}

/** A double tap: zoom in where the finger is, or back out when zoomed. */
export function toggleZoom(view: ZoomView, point: Point, frame: Size): ZoomView {
  return isZoomed(view) ? IDENTITY : zoomAt(view, point, DOUBLE_TAP_SCALE, frame);
}
