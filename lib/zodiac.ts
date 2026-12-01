import {
  AYANAMSAS,
  SIGNS,
  ayanamsa,
  nakshatraOf,
  type Ayanamsa,
  type NakshatraPlacement,
  type Placement,
  type Planet,
  type PointPlacement,
  type Sign,
} from "@astralsync/astro-core";
import type { ChartDisplay, WheelChart } from "./view-types";

/**
 * Which zodiac the chart is shown in. Snapshots are always computed and
 * stored tropically; the sidereal zodiac is a way of *reading* them — every
 * longitude moved back by the ayanamsa of the birth instant, signs and
 * degrees re-counted from there. The transform lives here, at the view
 * layer, so nothing stored ever changes and switching back is free.
 *
 * Client-safe: pure math over the stored chart.
 */

export const ZODIACS = ["tropical", "sidereal"] as const;
export type Zodiac = (typeof ZODIACS)[number];

export interface ZodiacSettings {
  zodiac: Zodiac;
  ayanamsa: Ayanamsa;
}

export const DEFAULT_ZODIAC: ZodiacSettings = { zodiac: "tropical", ayanamsa: "lahiri" };

export function isZodiac(v: unknown): v is Zodiac {
  return (ZODIACS as readonly unknown[]).includes(v);
}

export function isAyanamsa(v: unknown): v is Ayanamsa {
  return (AYANAMSAS as readonly unknown[]).includes(v);
}

/** The cache key a stored AI text is filed under: "tropical", or
 *  "sidereal:lahiri" — a different ayanamsa is a different chart. */
export function zodiacKey(s: ZodiacSettings): string {
  return s.zodiac === "sidereal" ? `sidereal:${s.ayanamsa}` : "tropical";
}

function norm360(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function signAt(longitude: number): Sign {
  return SIGNS[Math.min(11, Math.floor(norm360(longitude) / 30))];
}

function reposition<T extends { longitude: number; sign: Sign; degreeInSign: number }>(
  body: T,
  offset: number,
): T {
  const longitude = norm360(body.longitude - offset);
  return { ...body, longitude, sign: signAt(longitude), degreeInSign: longitude % 30 };
}

/** Calculated points (nodes, lots, Lilith…) moved into the chart's zodiac. */
export function pointsForDisplay(
  points: PointPlacement[],
  display: ChartDisplay | undefined,
): PointPlacement[] {
  return display ? points.map((p) => reposition(p, display.offset)) : points;
}

/** A longitude of the displayed chart, back in the tropical zodiac of date —
 *  for anything defined there (the fixed stars, the solstice axis). */
export function tropicalLongitude(chart: WheelChart, longitude: number): number {
  return chart.display ? norm360(longitude + chart.display.offset) : longitude;
}

/**
 * The chart as the reader asked to see it. Tropical: the stored chart
 * itself. Sidereal: every longitude less the ayanamsa of the birth instant.
 * Aspects are angles between bodies and do not change. Houses turn with
 * the zodiac — except Whole Sign houses, which *are* the signs and so are
 * re-counted from the sidereal rising sign.
 */
export function chartForDisplay(chart: WheelChart, settings: ZodiacSettings): WheelChart {
  if (settings.zodiac !== "sidereal") return chart;
  const offset = ayanamsa(settings.ayanamsa, new Date(chart.input.utc));
  const display: ChartDisplay = { zodiac: "sidereal", ayanamsa: settings.ayanamsa, offset };

  let placements: Placement[] = chart.placements.map((p) => reposition(p, offset));
  let houses = chart.houses;
  if (houses !== null) {
    const ascendant = norm360(houses.ascendant - offset);
    const mc = norm360(houses.mc - offset);
    if (houses.system === "whole_sign") {
      const rising = Math.floor(ascendant / 30);
      houses = {
        ...houses,
        ascendant,
        mc,
        cusps: Array.from({ length: 12 }, (_, i) => ((rising + i) % 12) * 30),
      };
      placements = placements.map((p) => ({
        ...p,
        house:
          p.house === null ? null : ((SIGNS.indexOf(p.sign) - rising + 12) % 12) + 1,
      }));
    } else {
      houses = {
        ...houses,
        ascendant,
        mc,
        cusps: houses.cusps.map((c) => norm360(c - offset)),
      };
    }
  }

  const signOfPlanet = (planet: Planet): Sign =>
    placements.find((p) => p.planet === planet)?.sign ?? chart.bigThree[planet as "sun" | "moon"];
  return {
    ...chart,
    placements,
    houses,
    bigThree: {
      sun: signOfPlanet("sun"),
      moon: signOfPlanet("moon"),
      ascendant:
        chart.bigThree.ascendant === null
          ? null
          : houses !== null
            ? signAt(houses.ascendant)
            : chart.bigThree.ascendant,
    },
    display,
  };
}

export interface NakshatraRow {
  /** A planet, or "ascendant". */
  body: Planet | "ascendant";
  placement: NakshatraPlacement;
}

/**
 * The nakshatra of each planet and of the Ascendant — only for a chart
 * shown sidereally (the mansions are counted on that zodiac). The Moon's
 * comes first, as the tradition reads it first; a solar chart has no
 * Ascendant and its Moon is too uncertain to place in a 13° mansion.
 */
export function chartNakshatras(chart: WheelChart): NakshatraRow[] {
  if (!chart.display) return [];
  const rows: NakshatraRow[] = [];
  const order: Planet[] = ["moon", "sun"];
  const sorted = [
    ...order.flatMap((o) => chart.placements.filter((p) => p.planet === o)),
    ...chart.placements.filter((p) => !order.includes(p.planet)),
  ];
  for (const p of sorted) {
    if (chart.isSolarChart && p.planet === "moon") continue;
    rows.push({ body: p.planet, placement: nakshatraOf(p.longitude) });
  }
  if (chart.houses !== null && !chart.isSolarChart) {
    rows.splice(Math.min(2, rows.length), 0, {
      body: "ascendant",
      placement: nakshatraOf(chart.houses.ascendant),
    });
  }
  return rows;
}
