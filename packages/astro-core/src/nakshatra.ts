import { norm360 } from "./angles";

/**
 * The 27 nakshatras: the lunar mansions of the sidereal zodiac, each
 * 13°20′, counted from 0° of sidereal Aries. Every nakshatra has four padas
 * (quarters) of 3°20′ — 108 in all, one for each navamsa — and a planetary
 * lord in the Vimshottari order, which runs Ketu, Venus, Sun, Moon, Mars,
 * Rahu, Jupiter, Saturn, Mercury three times round.
 *
 * Takes a SIDEREAL longitude: convert first (sidereal.ts).
 */

export type NakshatraId =
  | "ashwini"
  | "bharani"
  | "krittika"
  | "rohini"
  | "mrigashira"
  | "ardra"
  | "punarvasu"
  | "pushya"
  | "ashlesha"
  | "magha"
  | "purva_phalguni"
  | "uttara_phalguni"
  | "hasta"
  | "chitra"
  | "swati"
  | "vishakha"
  | "anuradha"
  | "jyeshtha"
  | "mula"
  | "purva_ashadha"
  | "uttara_ashadha"
  | "shravana"
  | "dhanishta"
  | "shatabhisha"
  | "purva_bhadrapada"
  | "uttara_bhadrapada"
  | "revati";

/** The nine lords of the Vimshottari scheme (the nodes by their Indian names). */
export type NakshatraLord =
  | "ketu"
  | "venus"
  | "sun"
  | "moon"
  | "mars"
  | "rahu"
  | "jupiter"
  | "saturn"
  | "mercury";

export const NAKSHATRA_SPAN = 360 / 27;
export const PADA_SPAN = NAKSHATRA_SPAN / 4;

const LORD_ORDER: readonly NakshatraLord[] = [
  "ketu",
  "venus",
  "sun",
  "moon",
  "mars",
  "rahu",
  "jupiter",
  "saturn",
  "mercury",
];

/** [id, customary name] in zodiacal order. */
const TABLE: ReadonlyArray<readonly [NakshatraId, string]> = [
  ["ashwini", "Ashwini"],
  ["bharani", "Bharani"],
  ["krittika", "Krittika"],
  ["rohini", "Rohini"],
  ["mrigashira", "Mrigashira"],
  ["ardra", "Ardra"],
  ["punarvasu", "Punarvasu"],
  ["pushya", "Pushya"],
  ["ashlesha", "Ashlesha"],
  ["magha", "Magha"],
  ["purva_phalguni", "Purva Phalguni"],
  ["uttara_phalguni", "Uttara Phalguni"],
  ["hasta", "Hasta"],
  ["chitra", "Chitra"],
  ["swati", "Swati"],
  ["vishakha", "Vishakha"],
  ["anuradha", "Anuradha"],
  ["jyeshtha", "Jyeshtha"],
  ["mula", "Mula"],
  ["purva_ashadha", "Purva Ashadha"],
  ["uttara_ashadha", "Uttara Ashadha"],
  ["shravana", "Shravana"],
  ["dhanishta", "Dhanishta"],
  ["shatabhisha", "Shatabhisha"],
  ["purva_bhadrapada", "Purva Bhadrapada"],
  ["uttara_bhadrapada", "Uttara Bhadrapada"],
  ["revati", "Revati"],
];

export interface Nakshatra {
  id: NakshatraId;
  /** 1–27. */
  index: number;
  name: string;
  lord: NakshatraLord;
  /** Sidereal longitude where it begins, degrees. */
  start: number;
}

export const NAKSHATRAS: readonly Nakshatra[] = TABLE.map(([id, name], i) => ({
  id,
  index: i + 1,
  name,
  lord: LORD_ORDER[i % 9],
  start: i * NAKSHATRA_SPAN,
}));

export interface NakshatraPlacement {
  nakshatra: Nakshatra;
  /** 1–4. */
  pada: 1 | 2 | 3 | 4;
  /** Degrees into the nakshatra, [0, 13°20′). */
  degreeIn: number;
}

/** The nakshatra and pada holding a sidereal longitude. */
export function nakshatraOf(siderealLongitude: number): NakshatraPlacement {
  const lon = norm360(siderealLongitude);
  const i = Math.min(26, Math.floor(lon / NAKSHATRA_SPAN));
  const degreeIn = lon - i * NAKSHATRA_SPAN;
  const pada = (Math.min(3, Math.floor(degreeIn / PADA_SPAN)) + 1) as 1 | 2 | 3 | 4;
  return { nakshatra: NAKSHATRAS[i], pada, degreeIn };
}
