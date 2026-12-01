import { describe, expect, it } from "vitest";
import { HE } from "./i18n/he";
import {
  BOTTOM_TABS,
  MORE_LINKS,
  NAV_LINKS,
  bottomTabForPath,
  isCurrentSection,
} from "./navSections";

describe("isCurrentSection", () => {
  it("gives Today only the first screen", () => {
    expect(isCurrentSection("/", "/")).toBe(true);
    expect(isCurrentSection("/", "/profiles")).toBe(false);
    expect(isCurrentSection("/", "/journal")).toBe(false);
  });

  it("gives Profiles the list and every profile page", () => {
    expect(isCurrentSection("/profiles", "/profiles")).toBe(true);
    expect(isCurrentSection("/profiles", "/profile")).toBe(true);
    expect(isCurrentSection("/profiles", "/profile/")).toBe(true);
    expect(isCurrentSection("/profiles", "/profile/relocation")).toBe(true);
    expect(isCurrentSection("/profiles", "/profilex")).toBe(false);
  });

  it("matches a section and its sub-pages, not a lookalike prefix", () => {
    expect(isCurrentSection("/synastry", "/synastry/group")).toBe(true);
    expect(isCurrentSection("/synastry", "/synastry/group/")).toBe(true);
    expect(isCurrentSection("/chart", "/chart")).toBe(true);
    expect(isCurrentSection("/calendar", "/calendarx")).toBe(false);
  });

  it("marks exactly one header link on any of its pages", () => {
    const paths = [
      "/",
      "/profiles",
      "/profile",
      "/profile/edit/",
      "/calendar/day",
      "/settings",
      "/chart",
    ];
    for (const path of paths) {
      expect(NAV_LINKS.filter((l) => isCurrentSection(l.href, path))).toHaveLength(1);
    }
  });
});

describe("bottomTabForPath", () => {
  it("files every page under one of the five tabs", () => {
    expect(bottomTabForPath("/")).toBe("today");
    expect(bottomTabForPath("/profiles/")).toBe("profiles");
    expect(bottomTabForPath("/profile/")).toBe("profiles");
    expect(bottomTabForPath("/profile/birth-time/")).toBe("profiles");
    expect(bottomTabForPath("/onboarding/")).toBe("profiles");
    expect(bottomTabForPath("/calendar/day/")).toBe("calendar");
    expect(bottomTabForPath("/journal")).toBe("journal");
  });

  it("sends everything else to More", () => {
    for (const path of ["/more", "/synastry/group", "/chart", "/ephemeris", "/settings", "/offline"]) {
      expect(bottomTabForPath(path)).toBe("more");
    }
  });

  it("reaches every header destination from a tab or the More page", () => {
    const reachable = new Set([...BOTTOM_TABS, ...MORE_LINKS].map((l) => l.href));
    for (const l of NAV_LINKS) expect(reachable.has(l.href)).toBe(true);
  });
});

describe("navigation labels", () => {
  // These reach t() through a variable, which the source scan in
  // lib/i18n/i18n.test.ts cannot see.
  it("all have Hebrew", () => {
    const keys = [
      ...NAV_LINKS.map((l) => l.label),
      ...BOTTOM_TABS.map((l) => l.label),
      ...MORE_LINKS.flatMap((l) => [l.label, l.hint]),
    ];
    expect(keys.filter((k) => !(k in HE))).toEqual([]);
  });
});
