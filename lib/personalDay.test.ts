import { describe, expect, it } from "vitest";
import type { ContentIndex } from "./content";
import type { AspectWindow, WesternPeriodSummary } from "./forecast";
import {
  buildMyDay,
  MY_DAY_TRANSITS,
  numerologyOfDay,
  parseCivilDate,
  topTransits,
} from "./personalDay";

const window = (a: string, b: string, minOrb: number): AspectWindow =>
  ({
    a,
    b,
    type: "square",
    minOrb,
    closestDate: { year: 2026, month: 12, day: 1 },
    appliedAllPeriod: true,
  }) as AspectWindow;

const index = (entries: Record<string, string>): ContentIndex => ({
  version: "test",
  entries: new Map(
    Object.entries(entries).map(([key, title]) => [
      key,
      {
        key,
        category: "personal_year" as const,
        title,
        essence: null,
        bodyMd: `${title} body`,
      },
    ]),
  ),
});

const summary = (windows: AspectWindow[], moonUncertain = false) =>
  ({
    topAspects: windows,
    natal: { version: 3, isSolarChart: false, moonUncertain },
  }) as unknown as WesternPeriodSummary;

describe("parseCivilDate", () => {
  it("reads a real calendar date and nothing else", () => {
    expect(parseCivilDate("2026-12-01")).toEqual({ year: 2026, month: 12, day: 1 });
    expect(parseCivilDate("2028-02-29")).toEqual({ year: 2028, month: 2, day: 29 });
    expect(parseCivilDate("2026-02-30")).toBeNull();
    expect(parseCivilDate("2026-13-01")).toBeNull();
    expect(parseCivilDate("1/12/2026")).toBeNull();
    expect(parseCivilDate("")).toBeNull();
    expect(parseCivilDate(null)).toBeNull();
  });
});

describe("topTransits", () => {
  it("lists the tightest contacts first and keeps each one's own text", () => {
    const windows = [
      window("saturn", "sun", 1.4),
      window("moon", "venus", 0.2),
      window("jupiter", "moon", 0.9),
    ];
    const prose = [{ key: "k1", title: "Saturn square Sun", bodyMd: "slow" }, null, null];
    const top = topTransits(summary(windows), prose);
    expect(top.map((c) => `${c.a}-${c.b}`)).toEqual(["moon-venus", "jupiter-moon", "saturn-sun"]);
    expect(top[2].prose).toEqual({ title: "Saturn square Sun", bodyMd: "slow" });
    expect(top[0].prose).toBeNull();
  });

  it("caps the list", () => {
    const windows = Array.from({ length: 9 }, (_, i) => window("mars", "sun", i / 10));
    expect(topTransits(summary(windows), [])).toHaveLength(MY_DAY_TRANSITS);
    expect(topTransits(summary(windows), [], 2)).toHaveLength(2);
  });
});

describe("numerologyOfDay", () => {
  // Born 4 March: 3 + 4 = 7. 2026 reduces to 1, so the personal year is 8;
  // December (12 → 3) makes the month 11, a master number; the 1st makes
  // the day 12 → 3.
  const day = numerologyOfDay(
    "1990-03-04",
    { year: 2026, month: 12, day: 1 },
    index({ "personal_year/8": "Personal Year 8" }),
  );

  it("derives the personal year, month and day", () => {
    expect(day.year).toEqual({ value: 8, isMaster: false });
    expect(day.month).toEqual({ value: 11, isMaster: true });
    expect(day.day).toEqual({ value: 3, isMaster: false });
  });

  it("brings the personal year's entry when there is one", () => {
    expect(day.yearProse).toEqual({ title: "Personal Year 8", bodyMd: "Personal Year 8 body" });
    expect(
      numerologyOfDay("1990-03-04", { year: 2026, month: 12, day: 1 }, index({})).yearProse,
    ).toBeNull();
  });
});

describe("buildMyDay", () => {
  const base = {
    profile: { id: 7, displayName: "Dana", birthDate: "1990-03-04" },
    today: { year: 2026, month: 12, day: 1 },
    date: "2026-12-01",
    summary: summary([window("saturn", "sun", 1.4)], true),
    prose: [null],
    index: index({}),
    forecastBodyMd: null,
    llmEnabled: false,
    notes: [],
  };

  it("gathers the day for the card", () => {
    const day = buildMyDay(base);
    expect(day).toMatchObject({
      profileId: 7,
      displayName: "Dana",
      date: "2026-12-01",
      moonUncertain: true,
      transitCount: 1,
      forecast: null,
      llmEnabled: false,
      note: null,
    });
    expect(day.transits).toHaveLength(1);
  });

  it("carries the stored forecast and the newest note of the day", () => {
    const day = buildMyDay({
      ...base,
      forecastBodyMd: "A steady day.",
      llmEnabled: true,
      notes: [
        { id: 12, bodyMd: "evening", mood: "high" },
        { id: 11, bodyMd: "morning", mood: null },
      ],
    });
    expect(day.forecast).toEqual({ bodyMd: "A steady day." });
    expect(day.note).toEqual({ id: 12, bodyMd: "evening", mood: "high" });
  });

  it("counts every contact even when the list is capped", () => {
    const many = Array.from({ length: 8 }, (_, i) => window("mars", "sun", i / 10));
    const day = buildMyDay({ ...base, summary: summary(many), prose: [] });
    expect(day.transits).toHaveLength(MY_DAY_TRANSITS);
    expect(day.transitCount).toBe(8);
  });
});
