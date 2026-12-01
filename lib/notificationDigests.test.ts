import { describe, expect, it } from "vitest";
import { makeT } from "./i18n/translate";
import {
  DEFAULT_DIGEST_HOUR,
  DIGEST_MAX_LINES,
  buildDailyDigests,
  deliveredDays,
  digestId,
  localDayKey,
  nextDigestSchedule,
  sanitizeNotifySettings,
  type ProfileEvents,
} from "./notifications";
import type { CalendarAspectEvent } from "./transitCalendarCore";

/** A local wall-clock instant, so the tests hold in any timezone. */
const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute);

const hit = (
  when: Date,
  a: string,
  type: string,
  b: string,
  retrograde = false,
): CalendarAspectEvent =>
  ({
    kind: "aspect",
    utc: when.toISOString(),
    a,
    b,
    type,
    retrograde,
    pass: { n: 1, of: 1 },
  }) as unknown as CalendarAspectEvent;

const dana = (events: CalendarAspectEvent[]): ProfileEvents => ({
  profileId: 7,
  displayName: "Dana",
  events,
});

describe("buildDailyDigests", () => {
  const now = at(1, 6, 30);

  it("makes one summary per day that has a hit, at the chosen hour", () => {
    const digests = buildDailyDigests(
      [
        dana([
          hit(at(1, 14, 20), "mars", "square", "sun"),
          hit(at(1, 21, 5), "venus", "trine", "moon"),
          hit(at(3, 9, 0), "saturn", "opposition", "mercury", true),
        ]),
      ],
      now,
      14,
      8,
    );
    expect(digests.map((d) => d.dayKey)).toEqual(["2026-12-01", "2026-12-03"]);
    expect(digests[0].at).toEqual(at(1, 8));
    expect(digests[1].at).toEqual(at(3, 8));
    expect(digests[0].title).toBe("Today’s transits — Dana");
    expect(digests[0].body.split("\n")).toHaveLength(2);
    expect(digests[0].body).toContain("Mars square natal Sun");
    expect(digests[0].body.indexOf("Mars")).toBeLessThan(digests[0].body.indexOf("Venus"));
    expect(digests[1].body).toContain("Saturn opposition natal Mercury ℞");
    expect(digests[0].href).toBe("/profile?id=7&tab=transits&at=2026-12-01");
    expect(digests[0].id).toBe(20261201);
  });

  it("names the chart on each line only when several are notified", () => {
    const noa: ProfileEvents = {
      profileId: 9,
      displayName: "Noa",
      events: [hit(at(2, 10), "jupiter", "trine", "sun")],
    };
    const [digest] = buildDailyDigests(
      [dana([hit(at(2, 12), "mars", "square", "sun")]), noa],
      now,
      14,
      8,
    );
    expect(digest.title).toBe("Today’s transits");
    expect(digest.body).toContain("— Noa");
    expect(digest.body).toContain("— Dana");
    // Tapping opens the chart of the day's first contact.
    expect(digest.href).toBe("/profile?id=9&tab=transits&at=2026-12-02");
  });

  it("caps the lines and says how many more", () => {
    const many = Array.from({ length: 7 }, (_, i) => hit(at(2, 9 + i), "mars", "square", "sun"));
    const [digest] = buildDailyDigests([dana(many)], now, 14, 8);
    const lines = digest.body.split("\n");
    expect(lines).toHaveLength(DIGEST_MAX_LINES + 1);
    expect(lines[DIGEST_MAX_LINES]).toBe("and 3 more");
  });

  it("ignores hits outside the window", () => {
    const digests = buildDailyDigests(
      [dana([hit(at(20, 9), "mars", "square", "sun"), hit(new Date(2026, 10, 30, 9), "sun", "trine", "moon")])],
      now,
      14,
      8,
    );
    expect(digests).toEqual([]);
  });

  it("sends today's summary shortly when its hour has passed, with what is still ahead", () => {
    const late = at(1, 10, 0);
    const [digest] = buildDailyDigests(
      [
        dana([
          hit(at(1, 9, 0), "sun", "sextile", "venus"), // already past
          hit(at(1, 14, 20), "mars", "square", "sun"),
        ]),
      ],
      late,
      14,
      8,
    );
    expect(digest.at.getTime()).toBe(late.getTime() + 60_000);
    expect(digest.body).toContain("Mars square");
    expect(digest.body).not.toContain("Sun sextile");
  });

  it("does not repeat a summary that already went out today", () => {
    const late = at(1, 10, 0);
    const profiles = [dana([hit(at(1, 14, 20), "mars", "square", "sun")])];
    expect(
      buildDailyDigests(profiles, late, 14, 8, makeT("en"), {
        delivered: new Set(["2026-12-01"]),
      }),
    ).toEqual([]);
    // Nothing left today: nothing to send late either.
    expect(buildDailyDigests(profiles, at(1, 18), 14, 8)).toEqual([]);
  });

  it("writes Hebrew when asked", () => {
    const [digest] = buildDailyDigests(
      [dana([hit(at(2, 12), "mars", "square", "sun")])],
      now,
      14,
      8,
      makeT("he"),
    );
    expect(digest.title).toMatch(/[֐-׿]/);
    expect(digest.body).toMatch(/[֐-׿]/);
    expect(digest.body).not.toMatch(/[A-Za-z]{3,}/);
  });
});

describe("the schedule record", () => {
  const now = at(5, 10).getTime();
  const previous = {
    "2026-11-20": at(1, 8).getTime() - 11 * 86_400_000, // long gone
    "2026-12-04": at(4, 8).getTime(),
    "2026-12-05": at(5, 8).getTime(),
    "2026-12-06": at(6, 8).getTime(),
  };

  it("knows which days were already due", () => {
    expect([...deliveredDays(previous, now)].sort()).toEqual([
      "2026-11-20",
      "2026-12-04",
      "2026-12-05",
    ]);
  });

  it("keeps recent delivered days and the new plan, and forgets the rest", () => {
    const next = nextDigestSchedule(
      previous,
      [
        {
          id: 20261207,
          dayKey: "2026-12-07",
          at: at(7, 8),
          title: "",
          body: "",
          href: "/",
        },
      ],
      now,
    );
    expect(Object.keys(next).sort()).toEqual(["2026-12-04", "2026-12-05", "2026-12-07"]);
  });
});

describe("helpers", () => {
  it("derives a stable id and day key", () => {
    expect(localDayKey(at(1, 23, 59))).toBe("2026-12-01");
    expect(digestId("2026-12-01")).toBe(20261201);
    expect(digestId("2026-12-01")).toBeLessThan(2 ** 31);
  });

  it("defaults the hour and rejects a bad one", () => {
    expect(sanitizeNotifySettings({ enabled: true }).hour).toBe(DEFAULT_DIGEST_HOUR);
    expect(sanitizeNotifySettings({ hour: 6 }).hour).toBe(6);
    expect(sanitizeNotifySettings({ hour: 24 }).hour).toBe(DEFAULT_DIGEST_HOUR);
    expect(sanitizeNotifySettings({ hour: "7" }).hour).toBe(DEFAULT_DIGEST_HOUR);
  });
});
