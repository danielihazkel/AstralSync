import { describe, expect, it } from "vitest";
import {
  clampView,
  IDENTITY,
  isZoomed,
  MAX_SCALE,
  panBy,
  pinchTo,
  toggleZoom,
  zoomAt,
} from "./pinchZoom";
import { swipeTarget, swipeVerdict } from "./swipe";

describe("swipeVerdict", () => {
  it("reads a quick sideways flick, mirrored for right-to-left", () => {
    expect(swipeVerdict({ dx: -120, dy: 10, ms: 200 }, false)).toBe("next");
    expect(swipeVerdict({ dx: 120, dy: -10, ms: 200 }, false)).toBe("prev");
    expect(swipeVerdict({ dx: 120, dy: 10, ms: 200 }, true)).toBe("next");
    expect(swipeVerdict({ dx: -120, dy: 10, ms: 200 }, true)).toBe("prev");
  });

  it("ignores scrolls, short nudges and slow drags", () => {
    // Mostly vertical: the page is being scrolled.
    expect(swipeVerdict({ dx: -90, dy: 80, ms: 200 }, false)).toBeNull();
    // Too short to be meant.
    expect(swipeVerdict({ dx: -40, dy: 0, ms: 100 }, false)).toBeNull();
    // Too slow: a drag, a text selection, a hesitation.
    expect(swipeVerdict({ dx: -200, dy: 0, ms: 900 }, false)).toBeNull();
  });
});

describe("swipeTarget", () => {
  const tabs = ["Chart", "Reading", "Details"] as const;

  it("moves one tab and stops at the ends", () => {
    expect(swipeTarget(tabs, "Chart", "next")).toBe("Reading");
    expect(swipeTarget(tabs, "Reading", "prev")).toBe("Chart");
    expect(swipeTarget(tabs, "Chart", "prev")).toBeNull();
    expect(swipeTarget(tabs, "Details", "next")).toBeNull();
  });
});

describe("pinch zoom", () => {
  const frame = { width: 300, height: 300 };

  it("grows from between the fingers", () => {
    // Fingers 100 px apart around the centre spread to 200 px: 2×, and the
    // content point under the midpoint stays under it.
    const view = pinchTo(IDENTITY, { x: 150, y: 150 }, 100, { x: 150, y: 150 }, 200, frame);
    expect(view.scale).toBe(2);
    expect(view.x).toBe(-150);
    expect(view.y).toBe(-150);
    expect((150 - view.x) / view.scale).toBe(150);
  });

  it("follows the fingers when they move together", () => {
    const start = { scale: 2, x: -150, y: -150 };
    const view = pinchTo(start, { x: 150, y: 150 }, 100, { x: 180, y: 120 }, 100, frame);
    expect(view).toEqual({ scale: 2, x: -120, y: -180 });
  });

  it("never zooms out past the whole wheel or in past the limit", () => {
    expect(pinchTo(IDENTITY, { x: 0, y: 0 }, 100, { x: 0, y: 0 }, 20, frame)).toEqual(IDENTITY);
    expect(pinchTo(IDENTITY, { x: 0, y: 0 }, 10, { x: 0, y: 0 }, 1000, frame).scale).toBe(
      MAX_SCALE,
    );
  });

  it("keeps the wheel covering the frame while panning", () => {
    const start = { scale: 2, x: -150, y: -150 };
    // Dragged far right and down: stops with the top-left corner in place.
    expect(panBy(start, 500, 500, frame)).toEqual({ scale: 2, x: 0, y: 0 });
    // Dragged far left and up: stops with the bottom-right corner in place.
    expect(panBy(start, -500, -500, frame)).toEqual({ scale: 2, x: -300, y: -300 });
    expect(panBy(start, 20, -30, frame)).toEqual({ scale: 2, x: -130, y: -180 });
  });

  it("double tap zooms in at the finger and back out", () => {
    const zoomed = toggleZoom(IDENTITY, { x: 100, y: 200 }, frame);
    expect(zoomed).toEqual({ scale: 2, x: -100, y: -200 });
    expect(isZoomed(zoomed)).toBe(true);
    expect(toggleZoom(zoomed, { x: 10, y: 10 }, frame)).toEqual(IDENTITY);
  });

  it("clamps a zoom aimed at a corner", () => {
    expect(zoomAt(IDENTITY, { x: 300, y: 300 }, 2, frame)).toEqual({ scale: 2, x: -300, y: -300 });
    expect(clampView({ scale: 9, x: 50, y: -5000 }, frame)).toEqual({
      scale: MAX_SCALE,
      x: 0,
      y: -900,
    });
  });
});
