import { describe, expect, it } from "vitest";
import { exportFileName, isShareCancel, staleExports } from "./saveFile";

describe("exportFileName", () => {
  it("sanitizes the base and keeps the extension", () => {
    expect(exportFileName("Dana Levi — natal.png")).toBe("dana-levi-natal.png");
    expect(exportFileName("astralsync-all-profiles-2026-12-01.json")).toBe(
      "astralsync-all-profiles-2026-12-01.json",
    );
    expect(exportFileName("נועה.svg")).toBe("נועה.svg");
  });

  it("copes with a name that has no extension", () => {
    expect(exportFileName("My Chart")).toBe("my-chart");
  });
});

describe("isShareCancel", () => {
  it("tells a dismissed share sheet from a real failure", () => {
    expect(isShareCancel(new Error("Share canceled"))).toBe(true);
    expect(isShareCancel(new Error("Share cancelled by user"))).toBe(true);
    expect(isShareCancel("Share canceled")).toBe(true);
    expect(isShareCancel(new Error("File not found"))).toBe(false);
    expect(isShareCancel(undefined)).toBe(false);
  });
});

describe("staleExports", () => {
  it("lists only files older than a day", () => {
    const now = Date.parse("2026-12-02T12:00:00Z");
    const hour = 3_600_000;
    expect(
      staleExports(
        [
          { name: "fresh.json", mtime: now - hour },
          { name: "edge.json", mtime: now - 24 * hour },
          { name: "old.png", mtime: now - 25 * hour },
          { name: "ancient.ics", mtime: now - 400 * hour },
        ],
        now,
      ),
    ).toEqual(["old.png", "ancient.ics"]);
  });
});
