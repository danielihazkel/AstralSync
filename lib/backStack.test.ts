import { beforeEach, describe, expect, it } from "vitest";
import {
  dismissTop,
  hasBackDismiss,
  normalizePath,
  pushBackDismiss,
  resetBackStack,
  resolveBack,
} from "./backStack";

beforeEach(resetBackStack);

describe("back stack", () => {
  it("closes overlays newest first", () => {
    const closed: string[] = [];
    pushBackDismiss(() => closed.push("palette"));
    pushBackDismiss(() => closed.push("zoom"));
    expect(hasBackDismiss()).toBe(true);
    expect(dismissTop()).toBe(true);
    expect(dismissTop()).toBe(true);
    expect(dismissTop()).toBe(false);
    expect(closed).toEqual(["zoom", "palette"]);
  });

  it("forgets an overlay that closed on its own", () => {
    const closed: string[] = [];
    const offA = pushBackDismiss(() => closed.push("a"));
    pushBackDismiss(() => closed.push("b"));
    offA();
    offA(); // unregistering twice is harmless
    expect(dismissTop()).toBe(true);
    expect(hasBackDismiss()).toBe(false);
    expect(closed).toEqual(["b"]);
  });
});

describe("resolveBack", () => {
  it("closes an overlay before anything else", () => {
    expect(resolveBack({ hasOverlay: true, canGoBack: true, path: "/" })).toBe("dismiss");
  });

  it("walks back through the pages", () => {
    expect(resolveBack({ hasOverlay: false, canGoBack: true, path: "/profile/?id=3" })).toBe(
      "history",
    );
  });

  it("goes to the first screen from a page opened with no history", () => {
    expect(resolveBack({ hasOverlay: false, canGoBack: false, path: "/journal/" })).toBe("home");
  });

  it("minimises from the first screen instead of exiting", () => {
    expect(resolveBack({ hasOverlay: false, canGoBack: false, path: "/" })).toBe("minimise");
    expect(resolveBack({ hasOverlay: false, canGoBack: false, path: "/?x=1" })).toBe("minimise");
  });
});

describe("normalizePath", () => {
  it("drops the trailing slash, query and hash", () => {
    expect(normalizePath("/profile/?id=3")).toBe("/profile");
    expect(normalizePath("/calendar/day/#top")).toBe("/calendar/day");
    expect(normalizePath("/")).toBe("/");
  });
});
