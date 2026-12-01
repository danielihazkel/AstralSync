import { describe, expect, it } from "vitest";
import {
  FIXED_STARS,
  SIGNS,
  fixedStarPosition,
  type Placement,
  type Planet,
  type PointPlacement,
} from "@astralsync/astro-core";
import { chartDegreeLore, minorDignities } from "./degreeLore";
import type { WheelChart } from "./view-types";

const UTC = "2000-01-01T12:00:00.000Z";

function placement(planet: Planet, longitude: number): Placement {
  return {
    planet,
    longitude,
    sign: SIGNS[Math.floor(longitude / 30)],
    degreeInSign: longitude % 30,
    house: 1,
    retrograde: false,
  };
}

/** Whole-sign cusps from an Ascendant longitude. */
function houses(ascendant: number): NonNullable<WheelChart["houses"]> {
  const first = Math.floor(ascendant / 30) * 30;
  return {
    system: "whole_sign",
    cusps: Array.from({ length: 12 }, (_, i) => (first + i * 30) % 360),
    ascendant,
    mc: (ascendant + 270) % 360,
    fallbackApplied: false,
  } as unknown as NonNullable<WheelChart["houses"]>;
}

function chart(placements: Placement[], over: Partial<WheelChart> = {}): WheelChart {
  return {
    schemaVersion: 1,
    input: {
      utc: UTC,
      latitude: 0,
      longitude: 0,
      houseSystem: "whole_sign",
      timeCertainty: "exact",
    },
    isSolarChart: false,
    houses: null,
    placements,
    bigThree: { sun: "aries", moon: "aries", ascendant: null },
    aspects: [],
    uncertainties: [],
    engine: { name: "test", version: "0" },
    tzWarnings: [],
    ...over,
  } as WheelChart;
}

const regulus = fixedStarPosition(
  FIXED_STARS.find((s) => s.id === "regulus")!,
  new Date(UTC),
).longitude;

describe("chartDegreeLore", () => {
  it("names the lords of every planet's degree and scores the classical seven", () => {
    // Mars at 2° Aries: home, own face. Uranus has lords but no dignities.
    const lore = chartDegreeLore(chart([placement("mars", 2), placement("uranus", 2)]));
    expect(lore.lords.mars?.decan.ruler).toBe("mars");
    expect(lore.lords.uranus?.term.ruler).toBe("jupiter");
    expect(lore.dignities.mars?.score).toBe(6);
    expect(lore.dignities.uranus).toBeUndefined();
    expect(minorDignities(lore.dignities.mars!)).toEqual(["face"]);
  });

  it("works out the sect from the horizon and counts triplicity by it", () => {
    // Sun at 15° Sagittarius, the day lord of fire. Ascendant in Pisces puts
    // it in the 10th house — above the horizon; in Gemini, the 7th... below
    // is the 1st–6th: Ascendant in Sagittarius 20° puts the Sun in the 1st.
    const sun = placement("sun", 255);
    const day = chartDegreeLore(chart([sun], { houses: houses(335) }));
    expect(day.isDay).toBe(true);
    expect(minorDignities(day.dignities.sun!)).toEqual(["triplicity"]);

    const night = chartDegreeLore(chart([sun], { houses: houses(170) }));
    expect(night.isDay).toBe(false);
    expect(minorDignities(night.dignities.sun!)).toEqual(["peregrine"]);

    const unknown = chartDegreeLore(chart([sun]));
    expect(unknown.isDay).toBeNull();
    expect(minorDignities(unknown.dignities.sun!)).toEqual(["triplicity"]);
  });

  it("finds stars on planets, points and angles", () => {
    const node: PointPlacement = {
      point: "north_node",
      longitude: regulus - 0.5,
      sign: "leo",
      degreeInSign: (regulus - 0.5) % 30,
      house: null,
      retrograde: true,
    };
    const vertex: PointPlacement = { ...node, point: "vertex" };
    const lore = chartDegreeLore(
      chart([placement("venus", regulus + 0.3)], { houses: houses(regulus + 0.8) }),
      [node, vertex],
    );
    const hits = lore.stars.filter((s) => s.star.id === "regulus").map((s) => s.target);
    expect(hits).toEqual(["venus", "north_node", "ascendant"]);
  });

  it("trusts only what a solar chart can know", () => {
    const lore = chartDegreeLore(
      chart(
        [
          placement("sun", regulus),
          placement("moon", regulus),
          placement("saturn", regulus),
        ],
        { isSolarChart: true },
      ),
    );
    // No Moon at all; the Sun keeps its lords but is not held against the stars.
    expect(lore.lords.moon).toBeUndefined();
    expect(lore.dignities.moon).toBeUndefined();
    expect(lore.lords.sun).toBeDefined();
    expect(lore.isDay).toBeNull();
    expect(lore.stars.map((s) => s.target)).toEqual(["saturn"]);
  });
});
