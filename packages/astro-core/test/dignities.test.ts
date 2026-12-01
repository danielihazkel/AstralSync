import { describe, expect, it } from "vitest";
import {
  DIGNITY_POINTS,
  EXALTATIONS,
  TRIPLICITY_RULERS,
  decanOf,
  degreeLords,
  essentialDignities,
  essentialDignity,
  solarCondition,
  termOf,
  termsOf,
  type TermRuler,
} from "../src/dignities";
import { TRADITIONAL_RULERS } from "../src/profections";
import { PLANETS, SIGNS, type Planet } from "../src/types";

const CLASSICAL: Planet[] = [
  "sun",
  "moon",
  "mercury",
  "venus",
  "mars",
  "jupiter",
  "saturn",
];

describe("essentialDignity", () => {
  it("reports domicile in every ruled sign", () => {
    for (const sign of SIGNS) {
      expect(essentialDignity(TRADITIONAL_RULERS[sign], sign)).toBe(
        "domicile",
      );
    }
  });

  it("reports detriment opposite every domicile", () => {
    expect(essentialDignity("mars", "libra")).toBe("detriment");
    expect(essentialDignity("venus", "aries")).toBe("detriment");
    expect(essentialDignity("saturn", "cancer")).toBe("detriment");
    expect(essentialDignity("moon", "capricorn")).toBe("detriment");
    expect(essentialDignity("sun", "aquarius")).toBe("detriment");
  });

  it("reports the classical exaltations and their falls", () => {
    expect(essentialDignity("saturn", "libra")).toBe("exaltation");
    expect(essentialDignity("saturn", "aries")).toBe("fall");
    expect(essentialDignity("sun", "aries")).toBe("exaltation");
    expect(essentialDignity("sun", "libra")).toBe("fall");
    expect(essentialDignity("jupiter", "cancer")).toBe("exaltation");
    expect(essentialDignity("jupiter", "capricorn")).toBe("fall");
    expect(essentialDignity("moon", "taurus")).toBe("exaltation");
    expect(essentialDignity("moon", "scorpio")).toBe("fall");
  });

  it("ranks domicile over exaltation for Mercury in Virgo", () => {
    // Virgo is both Mercury's domicile and its exaltation; likewise Pisces
    // is both its detriment and its fall — the stronger label wins.
    expect(essentialDignity("mercury", "virgo")).toBe("domicile");
    expect(essentialDignity("mercury", "pisces")).toBe("detriment");
  });

  it("is null for neutral placements and for the moderns everywhere", () => {
    expect(essentialDignity("venus", "gemini")).toBeNull();
    expect(essentialDignity("mars", "sagittarius")).toBeNull();
    for (const planet of PLANETS.filter((p) => !CLASSICAL.includes(p))) {
      expect(EXALTATIONS[planet]).toBeUndefined();
      for (const sign of SIGNS) {
        expect(essentialDignity(planet, sign)).toBeNull();
      }
    }
  });
});

/** Degrees of longitude for a sign and a degree within it. */
const lon = (sign: (typeof SIGNS)[number], degree: number) =>
  SIGNS.indexOf(sign) * 30 + degree;

describe("the Egyptian terms", () => {
  it("fills every sign with five terms and no gaps", () => {
    for (const sign of SIGNS) {
      const terms = termsOf(sign);
      expect(terms).toHaveLength(5);
      expect(terms[0].start).toBe(0);
      expect(terms[4].end).toBe(30);
      for (let i = 1; i < 5; i += 1) expect(terms[i].start).toBe(terms[i - 1].end);
      // Each of the five planets holds exactly one term in each sign.
      expect(new Set(terms.map((t) => t.ruler)).size).toBe(5);
    }
  });

  it("adds up to the greater years of each planet", () => {
    // The check the ancient sources themselves give for the table.
    const total: Record<TermRuler, number> = {
      mercury: 0,
      venus: 0,
      mars: 0,
      jupiter: 0,
      saturn: 0,
    };
    for (const sign of SIGNS) {
      for (const t of termsOf(sign)) total[t.ruler] += t.end - t.start;
    }
    expect(total).toEqual({ saturn: 57, jupiter: 79, mars: 66, venus: 82, mercury: 76 });
  });

  it("puts a degree in the term that contains it", () => {
    expect(termOf(lon("aries", 0)).ruler).toBe("jupiter");
    expect(termOf(lon("aries", 5.99)).ruler).toBe("jupiter");
    expect(termOf(lon("aries", 6)).ruler).toBe("venus");
    expect(termOf(lon("leo", 12)).ruler).toBe("saturn");
    expect(termOf(lon("sagittarius", 11.5)).ruler).toBe("jupiter");
    expect(termOf(lon("pisces", 29.999)).ruler).toBe("saturn");
    expect(termOf(360).ruler).toBe("jupiter"); // wraps to 0° Aries
    expect(termOf(-0.5).ruler).toBe("saturn"); // 29.5° Pisces
  });
});

describe("the faces", () => {
  it("runs the Chaldean order from Mars at the first decan of Aries", () => {
    const order = ["mars", "sun", "venus", "mercury", "moon", "saturn", "jupiter"];
    for (let d = 0; d < 36; d += 1) {
      const decan = decanOf(d * 10 + 5);
      expect(decan.ordinal).toBe(d);
      expect(decan.ruler).toBe(order[d % 7]);
      expect(decan.sign).toBe(SIGNS[Math.floor(d / 3)]);
      expect(decan.index).toBe((d % 3) + 1);
    }
    // The round closes where it opened.
    expect(decanOf(lon("pisces", 25)).ruler).toBe("mars");
    // Well-known faces as a second witness.
    expect(decanOf(lon("leo", 3)).ruler).toBe("saturn");
    expect(decanOf(lon("libra", 15)).ruler).toBe("saturn");
    expect(decanOf(lon("cancer", 25)).ruler).toBe("moon");
  });

  it("puts the boundary degree in the later decan", () => {
    expect(decanOf(lon("taurus", 9.999)).index).toBe(1);
    expect(decanOf(lon("taurus", 10)).index).toBe(2);
    expect(decanOf(lon("taurus", 20)).index).toBe(3);
  });
});

describe("degreeLords", () => {
  it("names every lord of a degree", () => {
    const lords = degreeLords(lon("cancer", 14));
    expect(lords.sign).toBe("cancer");
    expect(lords.degree).toBeCloseTo(14);
    expect(lords.domicile).toBe("moon");
    expect(lords.exaltation).toBe("jupiter");
    expect(lords.element).toBe("water");
    expect(lords.triplicity).toEqual(TRIPLICITY_RULERS.water);
    expect(lords.term.ruler).toBe("mercury");
    expect(lords.decan.ruler).toBe("mercury");
  });

  it("has no exaltation lord in the signs nothing is exalted in", () => {
    for (const sign of ["gemini", "leo", "scorpio", "sagittarius", "aquarius"] as const) {
      expect(degreeLords(lon(sign, 1)).exaltation).toBeNull();
    }
  });
});

describe("essentialDignities", () => {
  it("is null for the moderns", () => {
    expect(essentialDignities("uranus", 10)).toBeNull();
    expect(essentialDignities("pluto", 200)).toBeNull();
  });

  it("stacks every dignity a planet holds", () => {
    // Mercury at 3° Virgo: at home, exalted, and in its own term (0–7).
    const m = essentialDignities("mercury", lon("virgo", 3), { isDay: true })!;
    expect(m.major).toBe("domicile");
    expect(m.domicile && m.exaltation && m.term).toBe(true);
    expect(m.triplicity).toBeNull();
    expect(m.face).toBe(false); // first decan of Virgo is the Sun's
    expect(m.peregrine).toBe(false);
    expect(m.score).toBe(
      DIGNITY_POINTS.domicile + DIGNITY_POINTS.exaltation + DIGNITY_POINTS.term,
    );
  });

  it("counts triplicity by the sect of the chart", () => {
    // Sun in Sagittarius: day lord of fire.
    const day = essentialDignities("sun", lon("sagittarius", 15), { isDay: true })!;
    expect(day.triplicity).toBe("day");
    expect(day.inSect).toBe(true);
    expect(day.peregrine).toBe(false);
    expect(day.score).toBe(DIGNITY_POINTS.triplicity);

    // The same Sun by night: named as the day lord, but it counts for nothing.
    const night = essentialDignities("sun", lon("sagittarius", 15), { isDay: false })!;
    expect(night.triplicity).toBe("day");
    expect(night.inSect).toBe(false);
    expect(night.peregrine).toBe(true);
    expect(night.score).toBe(DIGNITY_POINTS.peregrine);

    // Saturn takes part in fire by day and by night alike.
    for (const isDay of [true, false]) {
      const s = essentialDignities("saturn", lon("sagittarius", 2), { isDay })!;
      expect(s.triplicity).toBe("participating");
      expect(s.inSect).toBeNull();
      expect(s.peregrine).toBe(false);
    }

    // Without a birth time the lord is named and given the benefit.
    const unknown = essentialDignities("sun", lon("sagittarius", 15))!;
    expect(unknown.triplicity).toBe("day");
    expect(unknown.inSect).toBeNull();
    expect(unknown.score).toBe(DIGNITY_POINTS.triplicity);
  });

  it("finds a planet in its own face", () => {
    // Mars in the first decan of Aries: home and face (the term is Jupiter's).
    const mars = essentialDignities("mars", lon("aries", 2), { isDay: true })!;
    expect(mars.face).toBe(true);
    expect(mars.term).toBe(false);
    expect(mars.score).toBe(DIGNITY_POINTS.domicile + DIGNITY_POINTS.face);
  });

  it("scores a debilitated, peregrine planet at the bottom", () => {
    // Mars at 10° Libra by day: detriment, in the term of Mercury and the
    // face of Saturn. Nothing of its own anywhere.
    const mars = essentialDignities("mars", lon("libra", 10), { isDay: true })!;
    expect(mars.major).toBe("detriment");
    expect(mars.peregrine).toBe(true);
    expect(mars.score).toBe(DIGNITY_POINTS.detriment + DIGNITY_POINTS.peregrine);

    // Saturn in Aries: fall, but a triplicity lord of fire, so not peregrine.
    const saturn = essentialDignities("saturn", lon("aries", 10), { isDay: true })!;
    expect(saturn.fall).toBe(true);
    expect(saturn.peregrine).toBe(false);
    expect(saturn.score).toBe(DIGNITY_POINTS.fall + DIGNITY_POINTS.triplicity);
  });

  it("agrees with the sign-level label everywhere", () => {
    for (const planet of CLASSICAL) {
      for (const sign of SIGNS) {
        const full = essentialDignities(planet, lon(sign, 15))!;
        expect(full.major).toBe(essentialDignity(planet, sign));
      }
    }
  });
});

describe("solarCondition", () => {
  it("applies the classical thresholds on ecliptic separation", () => {
    expect(solarCondition(100.2, 100.0)).toBe("cazimi"); // 12′
    expect(solarCondition(100.3, 100.0)).toBe("combust"); // 18′
    expect(solarCondition(108.0, 100.0)).toBe("combust"); // 8°
    expect(solarCondition(110.0, 100.0)).toBe("under_beams"); // 10°
    expect(solarCondition(116.9, 100.0)).toBe("under_beams");
    expect(solarCondition(120.0, 100.0)).toBeNull(); // 20°
  });

  it("measures separation across the 0° wrap", () => {
    expect(solarCondition(359.9, 0.1)).toBe("cazimi");
    expect(solarCondition(355.0, 5.0)).toBe("under_beams");
  });
});
