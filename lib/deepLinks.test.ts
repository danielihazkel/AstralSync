import { describe, expect, it } from "vitest";
import { deepLinkHref, parseDeepLink } from "./deepLinks";

describe("parseDeepLink", () => {
  it("reads the four known places", () => {
    expect(parseDeepLink("astralsync://today")).toBe("today");
    expect(parseDeepLink("astralsync://note")).toBe("note");
    expect(parseDeepLink("astralsync://transits/")).toBe("transits");
    expect(parseDeepLink("ASTRALSYNC://Sky")).toBe("sky");
    expect(parseDeepLink("astralsync://note?from=shortcut")).toBe("note");
  });

  it("ignores everything else", () => {
    expect(parseDeepLink("astralsync://settings")).toBeNull();
    expect(parseDeepLink("astralsync://note/../../api/profiles")).toBeNull();
    expect(parseDeepLink("astralsync://profile?id=3")).toBeNull();
    expect(parseDeepLink("https://example.com/astralsync://note")).toBeNull();
    expect(parseDeepLink("com.astralsync.app://note")).toBeNull();
    expect(parseDeepLink("")).toBeNull();
    expect(parseDeepLink(null)).toBeNull();
  });
});

describe("deepLinkHref", () => {
  it("leads to fixed in-app paths", () => {
    expect(deepLinkHref("today", 4)).toBe("/");
    expect(deepLinkHref("note", 4)).toBe("/?note=1");
    expect(deepLinkHref("sky", null)).toBe("/chart");
    expect(deepLinkHref("transits", 4)).toBe("/profile?id=4&tab=transits");
  });

  it("opens the first screen when no chart is marked as the user's own", () => {
    expect(deepLinkHref("transits", null)).toBe("/");
  });
});
