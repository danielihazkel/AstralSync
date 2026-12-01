import { describe, expect, it } from "vitest";
import {
  autoBackupDue,
  autoBackupFileName,
  autoBackupsToPrune,
  DEFAULT_AUTO_BACKUP,
  exportHasProfiles,
  sanitizeAutoBackup,
} from "./autoBackup";

const now = new Date(2026, 11, 8, 9, 30); // 8 December 2026, local

describe("autoBackupDue", () => {
  it("is due at once on a fresh install, then weekly", () => {
    expect(autoBackupDue(DEFAULT_AUTO_BACKUP, now)).toBe(true);
    const at = (daysAgo: number) => ({
      ...DEFAULT_AUTO_BACKUP,
      lastAt: new Date(now.getTime() - daysAgo * 86_400_000).toISOString(),
    });
    expect(autoBackupDue(at(1), now)).toBe(false);
    expect(autoBackupDue(at(6.9), now)).toBe(false);
    expect(autoBackupDue(at(7), now)).toBe(true);
    expect(autoBackupDue(at(40), now)).toBe(true);
  });

  it("never runs when switched off", () => {
    expect(autoBackupDue({ ...DEFAULT_AUTO_BACKUP, enabled: false }, now)).toBe(false);
  });
});

describe("autoBackupFileName", () => {
  it("is dated by the local day", () => {
    expect(autoBackupFileName(now)).toBe("astralsync-auto-2026-12-08.json");
    expect(autoBackupFileName(new Date(2027, 0, 3))).toBe("astralsync-auto-2027-01-03.json");
  });
});

describe("autoBackupsToPrune", () => {
  it("removes all but the newest three automatic copies", () => {
    expect(
      autoBackupsToPrune([
        "astralsync-auto-2026-12-08.json",
        "astralsync-auto-2026-11-10.json",
        "astralsync-auto-2026-12-01.json",
        "astralsync-auto-2026-11-17.json",
        "astralsync-auto-2026-11-24.json",
      ]),
    ).toEqual(["astralsync-auto-2026-11-10.json", "astralsync-auto-2026-11-17.json"]);
  });

  it("never touches anything else in the folder", () => {
    expect(
      autoBackupsToPrune(
        [
          "astralsync-all-profiles-2026-01-01.json",
          "notes.txt",
          "astralsync-auto-2026-12-08.json",
          "astralsync-auto-2026-12-01.json",
          "astralsync-auto-latest.json",
        ],
        1,
      ),
    ).toEqual(["astralsync-auto-2026-12-01.json"]);
  });
});

describe("exportHasProfiles", () => {
  it("refuses to copy an empty installation", () => {
    expect(exportHasProfiles({ exportVersion: 1, bundle: true, profiles: [] })).toBe(false);
    expect(exportHasProfiles({ profiles: [{ id: 1 }] })).toBe(true);
    expect(exportHasProfiles(null)).toBe(false);
    expect(exportHasProfiles({})).toBe(false);
  });
});

describe("sanitizeAutoBackup", () => {
  it("falls back to defaults on anything malformed", () => {
    expect(sanitizeAutoBackup("x")).toEqual(DEFAULT_AUTO_BACKUP);
    expect(sanitizeAutoBackup({ enabled: "yes", lastAt: "not a date", failed: 1 })).toEqual(
      DEFAULT_AUTO_BACKUP,
    );
    expect(
      sanitizeAutoBackup({ enabled: false, lastAt: "2026-12-01T08:00:00.000Z", failed: true }),
    ).toEqual({ enabled: false, lastAt: "2026-12-01T08:00:00.000Z", failed: true });
  });
});
