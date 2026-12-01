import {
  SIGNS,
  degreeLords,
  essentialDignities,
  fixedStarContacts,
  isDayChart,
  type DegreeLords,
  type EssentialDignities,
  type FixedStarContact,
  type Placement,
  type Planet,
  type PointName,
  type PointPlacement,
} from "@astralsync/astro-core";
import type { WheelChart } from "./view-types";
import { tropicalLongitude } from "./zodiac";

/**
 * What the degree itself says about a placement — read-time decoration over
 * the stored chart, never persisted (the same contract as lib/dignityDisplay,
 * which keeps the sign-level label): the lords of the degree, the five
 * essential dignities with their score, and the fixed stars it stands on.
 * Pure math, safe on the client.
 *
 * On a chart shown sidereally (lib/zodiac.ts) the lords and dignities follow
 * the sidereal signs it is displayed in; the stars are fixed in the sky, so
 * each body is taken back to its tropical longitude to be held against them.
 */

/** Anything a fixed star can be conjunct. */
export type StarTarget = Planet | PointName | "ascendant" | "mc";

export interface DegreeLore {
  /** The chart's sect, or null without a trustworthy horizon. */
  isDay: boolean | null;
  /** The lords of each planet's and point's degree. */
  lords: Partial<Record<Planet | PointName, DegreeLords>>;
  /** The five dignities of the seven classical planets. */
  dignities: Partial<Record<Planet, EssentialDignities>>;
  /** Stars conjunct a planet, point or angle; tightest first per target. */
  stars: FixedStarContact<StarTarget>[];
}

/** Bodies slow enough that a noon estimate still knows their degree. */
const SLOW: ReadonlySet<Planet> = new Set(["jupiter", "saturn", "uranus", "neptune", "pluto"]);

/** The Vertex and East Point are sensitive directions, not bodies. */
const STARLESS_POINTS: ReadonlySet<PointName> = new Set(["vertex", "east_point"]);

/** The position the rest of the app reads a placement by: its stored sign
 *  and the degree within it. */
function signLongitude(p: { sign: Placement["sign"]; degreeInSign: number }): number {
  return SIGNS.indexOf(p.sign) * 30 + p.degreeInSign;
}

/**
 * Degree lore for one chart. A solar chart (birth time unknown) is a noon
 * estimate: the Moon can be six degrees off, so it gets nothing here; the
 * sect is unknown, so triplicity is given the benefit of the doubt; and only
 * the slow planets are held against the stars.
 */
export function chartDegreeLore(chart: WheelChart, points: PointPlacement[] = []): DegreeLore {
  const solar = chart.isSolarChart;
  const sun = chart.placements.find((p) => p.planet === "sun");
  const isDay =
    !solar && chart.houses !== null && sun
      ? isDayChart(sun.longitude, chart.houses.cusps)
      : null;

  const lords: DegreeLore["lords"] = {};
  const dignities: DegreeLore["dignities"] = {};
  const targets: Array<{ key: StarTarget; longitude: number }> = [];

  for (const p of chart.placements) {
    if (solar && p.planet === "moon") continue;
    const lon = signLongitude(p);
    lords[p.planet] = degreeLords(lon);
    const full = essentialDignities(p.planet, lon, isDay === null ? {} : { isDay });
    if (full) dignities[p.planet] = full;
    if (!solar || SLOW.has(p.planet)) {
      targets.push({ key: p.planet, longitude: tropicalLongitude(chart, p.longitude) });
    }
  }
  if (!solar) {
    for (const pt of points) {
      lords[pt.point] = degreeLords(signLongitude(pt));
      if (!STARLESS_POINTS.has(pt.point)) {
        targets.push({ key: pt.point, longitude: tropicalLongitude(chart, pt.longitude) });
      }
    }
    if (chart.houses !== null) {
      targets.push({
        key: "ascendant",
        longitude: tropicalLongitude(chart, chart.houses.ascendant),
      });
      targets.push({ key: "mc", longitude: tropicalLongitude(chart, chart.houses.mc) });
    }
  }

  return {
    isDay,
    lords,
    dignities,
    stars: fixedStarContacts(targets, new Date(chart.input.utc)),
  };
}

/** The minor dignities a planet holds, in rank order — what the reading and
 *  the detail card add to the sign-level label. */
export type MinorDignity = "triplicity" | "term" | "face" | "peregrine";

export function minorDignities(d: EssentialDignities): MinorDignity[] {
  const out: MinorDignity[] = [];
  if (d.triplicity !== null && d.inSect !== false) out.push("triplicity");
  if (d.term) out.push("term");
  if (d.face) out.push("face");
  if (d.peregrine) out.push("peregrine");
  return out;
}
