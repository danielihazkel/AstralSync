import { describe, expect, it } from "vitest";
import * as Astronomy from "astronomy-engine";
import { NAKSHATRAS, NAKSHATRA_SPAN, nakshatraOf } from "../src/nakshatra";
import { AYANAMSAS, ayanamsa, toSiderealLongitude } from "../src/sidereal";

const J2000 = new Date("2000-01-01T12:00:00Z");

/** A Julian day (TT) as a Date. */
function fromJd(jd: number): Date {
  return Astronomy.AstroTime.FromTerrestrialTime(jd - 2_451_545.0).date;
}

/** The nutation in longitude at a date, degrees. */
function dpsi(utc: Date): number {
  return Astronomy.e_tilt(Astronomy.MakeTime(utc)).dpsi / 3600;
}

describe("ayanamsa", () => {
  it("returns each school's defining value at its own epoch", () => {
    // The definitions of the Swiss Ephemeris (mean values; ours is counted
    // on the true ecliptic, so the nutation of the date comes back off).
    const epochs = [
      ["lahiri", 2_435_553.5, 23.250182778 - 0.004658035],
      ["fagan_bradley", 2_433_282.42346, 24.042044444],
      ["krishnamurti", 2_415_020.0, 360 - 337.636111],
    ] as const;
    for (const [kind, jd, mean] of epochs) {
      const at = fromJd(jd);
      expect(ayanamsa(kind, at) - dpsi(at)).toBeCloseTo(mean, 6);
    }
  });

  it("gives the values the ephemerides print for 2000", () => {
    // Lahiri 23°51′, Fagan/Bradley 24°44′, Krishnamurti 23°45′ on 1 January
    // 2000 — a witness independent of the epoch definitions above.
    expect(ayanamsa("lahiri", J2000)).toBeCloseTo(23 + 51 / 60, 1);
    expect(ayanamsa("fagan_bradley", J2000)).toBeCloseTo(24 + 44 / 60, 1);
    expect(ayanamsa("krishnamurti", J2000)).toBeCloseTo(23 + 45 / 60, 1);
    expect(Math.abs(ayanamsa("lahiri", J2000) - (23 + 51 / 60 + 11 / 3600))).toBeLessThan(0.005);
  });

  it("grows by precession — about 50.3″ a year", () => {
    for (const kind of AYANAMSAS) {
      const a = ayanamsa(kind, new Date("1950-01-01T00:00:00Z"));
      const b = ayanamsa(kind, new Date("2050-01-01T00:00:00Z"));
      const perYear = ((b - a) * 3600) / 100;
      expect(perYear).toBeGreaterThan(50.1);
      expect(perYear).toBeLessThan(50.5);
    }
  });

  it("keeps the schools in their known order", () => {
    // Fagan/Bradley runs about 53′ ahead of Lahiri, Krishnamurti about 6′ behind.
    const lahiri = ayanamsa("lahiri", J2000);
    expect(ayanamsa("fagan_bradley", J2000) - lahiri).toBeCloseTo(0.883, 2);
    expect(lahiri - ayanamsa("krishnamurti", J2000)).toBeCloseTo(0.097, 2);
  });
});

describe("toSiderealLongitude", () => {
  it("subtracts the ayanamsa and wraps", () => {
    const a = ayanamsa("lahiri", J2000);
    expect(toSiderealLongitude(100, "lahiri", J2000)).toBeCloseTo(100 - a, 9);
    expect(toSiderealLongitude(10, "lahiri", J2000)).toBeCloseTo(370 - a, 9);
  });
});

describe("nakshatraOf", () => {
  it("has 27 mansions of 13°20′ with the Vimshottari lords three times round", () => {
    expect(NAKSHATRAS).toHaveLength(27);
    expect(NAKSHATRA_SPAN).toBeCloseTo(13 + 20 / 60, 9);
    const lords = ["ketu", "venus", "sun", "moon", "mars", "rahu", "jupiter", "saturn", "mercury"];
    NAKSHATRAS.forEach((n, i) => {
      expect(n.index).toBe(i + 1);
      expect(n.lord).toBe(lords[i % 9]);
      expect(n.start).toBeCloseTo(i * NAKSHATRA_SPAN, 9);
    });
    expect(new Set(NAKSHATRAS.map((n) => n.id)).size).toBe(27);
  });

  it("places longitudes by the well-known landmarks", () => {
    expect(nakshatraOf(0).nakshatra.id).toBe("ashwini");
    // Krittika straddles Aries and Taurus: 26°40′ Aries to 10° Taurus.
    expect(nakshatraOf(26 + 41 / 60).nakshatra.id).toBe("krittika");
    expect(nakshatraOf(39.9).nakshatra.id).toBe("krittika");
    expect(nakshatraOf(40.1).nakshatra.id).toBe("rohini");
    // Magha opens Leo and Mula opens Sagittarius — both Ketu's.
    expect(nakshatraOf(120).nakshatra.id).toBe("magha");
    expect(nakshatraOf(240).nakshatra.id).toBe("mula");
    expect(nakshatraOf(240).nakshatra.lord).toBe("ketu");
    expect(nakshatraOf(359.99).nakshatra.id).toBe("revati");
    expect(nakshatraOf(360).nakshatra.id).toBe("ashwini");
    expect(nakshatraOf(-1).nakshatra.id).toBe("revati");
  });

  it("counts four padas of 3°20′", () => {
    expect(nakshatraOf(0).pada).toBe(1);
    expect(nakshatraOf(3.34).pada).toBe(2);
    expect(nakshatraOf(6.67).pada).toBe(3);
    expect(nakshatraOf(10.01).pada).toBe(4);
    expect(nakshatraOf(13.3).pada).toBe(4);
    expect(nakshatraOf(13.34).pada).toBe(1);
    expect(nakshatraOf(50).degreeIn).toBeCloseTo(50 - 3 * NAKSHATRA_SPAN, 9);
  });
});
