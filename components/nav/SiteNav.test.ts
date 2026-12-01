import { describe, expect, it } from "vitest";
import { NAV_LINKS, isCurrentSection } from "./SiteNav";

// The section logic lives in lib/navSections.ts (and is tested there);
// this guards the re-export the header and older imports rely on.
describe("SiteNav", () => {
  it("re-exports the section map", () => {
    expect(NAV_LINKS.map((l) => l.href)).toContain("/profiles");
    expect(isCurrentSection("/profiles", "/profile/")).toBe(true);
  });
});
