import { describe, expect, it } from "vitest";
import {
  SIGNS,
  ayanamsa,
  type Placement,
  type Planet,
  type PointPlacement,
} from "@astralsync/astro-core";
import type { WheelChart } from "./view-types";
import {
  DEFAULT_ZODIAC,
  chartForDisplay,
  chartNakshatras,
  pointsForDisplay,
  tropicalLongitude,
  zodiacKey,
} from "./zodiac";

const UTC = "1990-03-04T10:00:00.000Z";
const AYAN = ayanamsa("lahiri", new Date(UTC)); // about 23.72°

function placement(planet: Planet, longitude: number, house: number | null = 1): Placement {
  return {
    planet,
    longitude,
    sign: SIGNS[Math.floor(longitude / 30)],
    degreeInSign: longitude % 30,
    house,
    retrograde: false,
  };
}

function chart(over: Partial<WheelChart> = {}): WheelChart {
  return {
    schemaVersion: 1,
    input: { utc: UTC, latitude: 32, longitude: 34.8, houseSystem: "placidus", timeCertainty: "exact" },
    isSolarChart: false,
    houses: {
      system: "placidus",
      requestedSystem: "placidus",
      fallbackApplied: false,
      cusps: [100, 125, 152, 183, 217, 250, 280, 305, 332, 3, 37, 70],
      ascendant: 100,
      mc: 3,
    },
    // Sun 13° Pisces, Moon 10° Gemini, Mars 2° Aries.
    placements: [placement("sun", 343, 9), placement("moon", 70, 12), placement("mars", 2, 9)],
    bigThree: { sun: "pisces", moon: "gemini", ascendant: "cancer" },
    aspects: [{ a: "sun", b: "moon", type: "square", angle: 90, orb: 3 }],
    uncertainties: [],
    engine: { name: "test", version: "0" },
    tzWarnings: [],
    ...over,
  } as WheelChart;
}

const sidereal = { zodiac: "sidereal", ayanamsa: "lahiri" } as const;

describe("chartForDisplay", () => {
  it("returns the stored chart untouched for the tropical zodiac", () => {
    const c = chart();
    expect(chartForDisplay(c, DEFAULT_ZODIAC)).toBe(c);
  });

  it("takes the ayanamsa of the birth instant off every longitude", () => {
    const out = chartForDisplay(chart(), sidereal);
    expect(out.display).toEqual({ zodiac: "sidereal", ayanamsa: "lahiri", offset: AYAN });
    const sun = out.placements.find((p) => p.planet === "sun")!;
    expect(sun.longitude).toBeCloseTo(343 - AYAN, 9);
    expect(sun.sign).toBe("aquarius"); // 13° Pisces → 19° Aquarius
    expect(sun.degreeInSign).toBeCloseTo((343 - AYAN) % 30, 9);
    // 2° Aries wraps back into Pisces.
    const mars = out.placements.find((p) => p.planet === "mars")!;
    expect(mars.sign).toBe("pisces");
    expect(mars.longitude).toBeCloseTo(362 - AYAN, 9);
    expect(out.bigThree).toEqual({ sun: "aquarius", moon: "taurus", ascendant: "gemini" });
  });

  it("turns quadrant houses with the zodiac and leaves aspects alone", () => {
    const c = chart();
    const out = chartForDisplay(c, sidereal);
    expect(out.houses!.ascendant).toBeCloseTo(100 - AYAN, 9);
    expect(out.houses!.mc).toBeCloseTo(363 - AYAN, 9);
    expect(out.houses!.cusps[9]).toBeCloseTo(363 - AYAN, 9);
    // A planet stays in the house it was in, and the aspect list is the same object.
    expect(out.placements.map((p) => p.house)).toEqual([9, 12, 9]);
    expect(out.aspects).toBe(c.aspects);
    // The stored chart is not mutated.
    expect(c.placements[0].longitude).toBe(343);
    expect(c.display).toBeUndefined();
  });

  it("re-counts whole-sign houses from the sidereal rising sign", () => {
    const whole = chart({
      houses: {
        system: "whole_sign",
        requestedSystem: "whole_sign",
        fallbackApplied: false,
        cusps: Array.from({ length: 12 }, (_, i) => (90 + i * 30) % 360),
        ascendant: 100,
        mc: 3,
      },
      placements: [placement("sun", 343, 9), placement("moon", 70, 12), placement("mars", 2, 10)],
    });
    const out = chartForDisplay(whole, sidereal);
    // 10° Cancer rising becomes 16° Gemini rising: Gemini is the first house.
    expect(out.houses!.cusps[0]).toBe(60);
    expect(out.houses!.cusps[11]).toBe(30);
    // Sun now in Aquarius (9th from Gemini), Moon in Taurus (12th), Mars in Pisces (10th).
    expect(out.placements.map((p) => p.house)).toEqual([9, 12, 10]);
  });

  it("keeps a solar chart houseless", () => {
    const out = chartForDisplay(
      chart({ houses: null, isSolarChart: true, bigThree: { sun: "pisces", moon: "gemini", ascendant: null } }),
      sidereal,
    );
    expect(out.houses).toBeNull();
    expect(out.bigThree.ascendant).toBeNull();
  });
});

describe("helpers", () => {
  it("moves points with the chart and finds the way back", () => {
    const out = chartForDisplay(chart(), sidereal);
    const node: PointPlacement = {
      point: "north_node",
      longitude: 10,
      sign: "aries",
      degreeInSign: 10,
      house: 10,
      retrograde: true,
    };
    const [moved] = pointsForDisplay([node], out.display);
    expect(moved.sign).toBe("pisces");
    expect(moved.house).toBe(10);
    expect(tropicalLongitude(out, moved.longitude)).toBeCloseTo(10, 9);
    expect(pointsForDisplay([node], undefined)[0]).toBe(node);
    expect(tropicalLongitude(chart(), 10)).toBe(10);
  });

  it("files AI text by zodiac and ayanamsa", () => {
    expect(zodiacKey(DEFAULT_ZODIAC)).toBe("tropical");
    expect(zodiacKey({ zodiac: "tropical", ayanamsa: "krishnamurti" })).toBe("tropical");
    expect(zodiacKey(sidereal)).toBe("sidereal:lahiri");
  });
});

describe("chartNakshatras", () => {
  it("is empty for a tropical chart", () => {
    expect(chartNakshatras(chart())).toEqual([]);
  });

  it("lists the Moon first, then the Sun and the Ascendant", () => {
    const rows = chartNakshatras(chartForDisplay(chart(), sidereal));
    expect(rows.map((r) => r.body)).toEqual(["moon", "sun", "ascendant", "mars"]);
    // Moon at 70° − 23.72° = 46.28°: Rohini (40°–53°20′), second pada.
    expect(rows[0].placement.nakshatra.id).toBe("rohini");
    expect(rows[0].placement.pada).toBe(2);
    // Sun at 319.28°: Shatabhisha (306°40′–320°).
    expect(rows[1].placement.nakshatra.id).toBe("shatabhisha");
  });

  it("leaves out what a solar chart cannot know", () => {
    const rows = chartNakshatras(
      chartForDisplay(
        chart({ houses: null, isSolarChart: true, bigThree: { sun: "pisces", moon: "gemini", ascendant: null } }),
        sidereal,
      ),
    );
    expect(rows.map((r) => r.body)).toEqual(["sun", "mars"]);
  });
});
