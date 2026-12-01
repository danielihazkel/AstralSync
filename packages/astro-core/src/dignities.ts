import type { Planet, Sign } from "./types";
import { SIGNS } from "./types";
import { norm360, separation } from "./angles";
import { TRADITIONAL_RULERS } from "./profections";

/**
 * Essential dignities and solar conditions — the classical seven-planet
 * tables (the same pre-outer-planet doctrine as TRADITIONAL_RULERS; the
 * moderns get null throughout).
 *
 * Two layers. `essentialDignity()` is the sign-level label the app has always
 * shown: domicile, exaltation and their opposites. `essentialDignities()`
 * adds the three minor dignities, which need the degree and, for triplicity,
 * the sect of the chart. The minor tables are the ones the Hellenistic
 * sources agree on: the Dorothean triplicity lords, the Egyptian terms and
 * the Chaldean faces. (Ptolemy's own terms and the two-lord triplicities of
 * later English practice are the alternatives; they are not offered.)
 */

/** Classical exaltations (degree-specific traditions reduced to signs). */
export const EXALTATIONS: Partial<Record<Planet, Sign>> = {
  sun: "aries",
  moon: "taurus",
  mercury: "virgo",
  venus: "pisces",
  mars: "capricorn",
  jupiter: "cancer",
  saturn: "libra",
};

export type EssentialDignity =
  | "domicile"
  | "exaltation"
  | "detriment"
  | "fall";

function oppositeSign(sign: Sign): Sign {
  return SIGNS[(SIGNS.indexOf(sign) + 6) % 12];
}

/**
 * The planet's essential dignity in a sign, or null when neutral (or when
 * the planet is a modern with no classical dignities). Domicile outranks
 * exaltation where both hold — Mercury in Virgo is at home first, exalted
 * second — and detriment likewise outranks fall.
 */
export function essentialDignity(
  planet: Planet,
  sign: Sign,
): EssentialDignity | null {
  if (TRADITIONAL_RULERS[sign] === planet) return "domicile";
  if (TRADITIONAL_RULERS[oppositeSign(sign)] === planet) return "detriment";
  if (EXALTATIONS[planet] === sign) return "exaltation";
  const exaltation = EXALTATIONS[planet];
  if (exaltation && oppositeSign(exaltation) === sign) return "fall";
  return null;
}

// --- The minor dignities: triplicity, term, face ---

/** The seven planets the dignity tables know. */
export type ClassicalPlanet =
  | "sun"
  | "moon"
  | "mercury"
  | "venus"
  | "mars"
  | "jupiter"
  | "saturn";

export const CLASSICAL_PLANETS: readonly ClassicalPlanet[] = [
  "sun",
  "moon",
  "mercury",
  "venus",
  "mars",
  "jupiter",
  "saturn",
];

export function isClassicalPlanet(planet: Planet): planet is ClassicalPlanet {
  return (CLASSICAL_PLANETS as readonly Planet[]).includes(planet);
}

export type TriplicityElement = "fire" | "earth" | "air" | "water";
export type TriplicityRole = "day" | "night" | "participating";

const ELEMENT_ORDER: readonly TriplicityElement[] = [
  "fire",
  "earth",
  "air",
  "water",
];

/**
 * The Dorothean triplicity lords: one for a day chart, one for a night
 * chart, and a third that takes part in both.
 */
export const TRIPLICITY_RULERS: Record<
  TriplicityElement,
  Record<TriplicityRole, ClassicalPlanet>
> = {
  fire: { day: "sun", night: "jupiter", participating: "saturn" },
  earth: { day: "venus", night: "moon", participating: "mars" },
  air: { day: "saturn", night: "mercury", participating: "jupiter" },
  water: { day: "venus", night: "mars", participating: "moon" },
};

/** Only the five planets hold terms — the lights have none. */
export type TermRuler = "mercury" | "venus" | "mars" | "jupiter" | "saturn";

export interface Term {
  ruler: TermRuler;
  /** Degrees within the sign: the term covers [start, end). */
  start: number;
  end: number;
}

/** [ruler, end degree] in order; each sign's last term ends at 30. */
type TermRow = ReadonlyArray<readonly [TermRuler, number]>;

/**
 * The Egyptian terms (bounds), the table Dorotheus, Valens, Paulus and
 * Firmicus all give. A check that travels with the table: each planet's
 * degrees across the zodiac add up to its "greater years" — Saturn 57,
 * Jupiter 79, Mars 66, Venus 82, Mercury 76 — which the tests assert.
 */
const EGYPTIAN_TERMS: Record<Sign, TermRow> = {
  aries: [["jupiter", 6], ["venus", 12], ["mercury", 20], ["mars", 25], ["saturn", 30]],
  taurus: [["venus", 8], ["mercury", 14], ["jupiter", 22], ["saturn", 27], ["mars", 30]],
  gemini: [["mercury", 6], ["jupiter", 12], ["venus", 17], ["mars", 24], ["saturn", 30]],
  cancer: [["mars", 7], ["venus", 13], ["mercury", 19], ["jupiter", 26], ["saturn", 30]],
  leo: [["jupiter", 6], ["venus", 11], ["saturn", 18], ["mercury", 24], ["mars", 30]],
  virgo: [["mercury", 7], ["venus", 17], ["jupiter", 21], ["mars", 28], ["saturn", 30]],
  libra: [["saturn", 6], ["mercury", 14], ["jupiter", 21], ["venus", 28], ["mars", 30]],
  scorpio: [["mars", 7], ["venus", 11], ["mercury", 19], ["jupiter", 24], ["saturn", 30]],
  sagittarius: [["jupiter", 12], ["venus", 17], ["mercury", 21], ["saturn", 26], ["mars", 30]],
  capricorn: [["mercury", 7], ["jupiter", 14], ["venus", 22], ["saturn", 26], ["mars", 30]],
  aquarius: [["mercury", 7], ["venus", 13], ["jupiter", 20], ["mars", 25], ["saturn", 30]],
  pisces: [["venus", 12], ["jupiter", 16], ["mercury", 19], ["mars", 28], ["saturn", 30]],
};

/** The five terms of a sign, in order, with their degree spans. */
export function termsOf(sign: Sign): Term[] {
  let start = 0;
  return EGYPTIAN_TERMS[sign].map(([ruler, end]) => {
    const term = { ruler, start, end };
    start = end;
    return term;
  });
}

/**
 * The Chaldean order, slowest to fastest, as the faces run through it:
 * the first decan of Aries is Mars's, and each next decan takes the next
 * planet in the order, all the way round to Mars again in the last of Pisces.
 */
const FACE_ORDER: readonly ClassicalPlanet[] = [
  "mars",
  "sun",
  "venus",
  "mercury",
  "moon",
  "saturn",
  "jupiter",
];

export interface Decan {
  sign: Sign;
  /** 1, 2 or 3 — the first, middle or last ten degrees of the sign. */
  index: 1 | 2 | 3;
  /** 0–35 around the zodiac, from the first decan of Aries. */
  ordinal: number;
  /** Its face ruler in the Chaldean order. */
  ruler: ClassicalPlanet;
}

function signIndexOf(longitude: number): number {
  // A longitude that rounds up to 360 belongs to Pisces, not a 13th sign.
  return Math.min(11, Math.floor(norm360(longitude) / 30));
}

function degreeInSign(longitude: number): number {
  return norm360(longitude) - signIndexOf(longitude) * 30;
}

/** The decan (face) a longitude falls in. */
export function decanOf(longitude: number): Decan {
  const signIndex = signIndexOf(longitude);
  const third = Math.min(2, Math.floor(degreeInSign(longitude) / 10));
  const ordinal = signIndex * 3 + third;
  return {
    sign: SIGNS[signIndex],
    index: (third + 1) as 1 | 2 | 3,
    ordinal,
    ruler: FACE_ORDER[ordinal % 7],
  };
}

/** The Egyptian term a longitude falls in. */
export function termOf(longitude: number): Term {
  const sign = SIGNS[signIndexOf(longitude)];
  const degree = degreeInSign(longitude);
  const terms = termsOf(sign);
  return terms.find((t) => degree < t.end) ?? terms[terms.length - 1];
}

export function elementOf(sign: Sign): TriplicityElement {
  return ELEMENT_ORDER[SIGNS.indexOf(sign) % 4];
}

/** Every lord a degree answers to — what a point that is not itself a
 *  classical planet (an angle, a node, an outer planet) can still be told. */
export interface DegreeLords {
  sign: Sign;
  degree: number;
  domicile: ClassicalPlanet;
  /** The planet exalted in this sign; five signs have none. */
  exaltation: ClassicalPlanet | null;
  element: TriplicityElement;
  triplicity: Record<TriplicityRole, ClassicalPlanet>;
  term: Term;
  decan: Decan;
}

export function degreeLords(longitude: number): DegreeLords {
  const sign = SIGNS[signIndexOf(longitude)];
  const element = elementOf(sign);
  const exalted = CLASSICAL_PLANETS.find((p) => EXALTATIONS[p] === sign);
  return {
    sign,
    degree: degreeInSign(longitude),
    domicile: TRADITIONAL_RULERS[sign] as ClassicalPlanet,
    exaltation: exalted ?? null,
    element,
    triplicity: TRIPLICITY_RULERS[element],
    term: termOf(longitude),
    decan: decanOf(longitude),
  };
}

/**
 * The customary points: domicile 5, exaltation 4, triplicity 3, term 2,
 * face 1; detriment and peregrine −5, fall −4. A convention for comparing
 * planets within one chart, not a measurement.
 */
export const DIGNITY_POINTS = {
  domicile: 5,
  exaltation: 4,
  triplicity: 3,
  term: 2,
  face: 1,
  detriment: -5,
  fall: -4,
  peregrine: -5,
} as const;

export interface EssentialDignities {
  planet: ClassicalPlanet;
  lords: DegreeLords;
  /** The sign-level label `essentialDignity()` gives. */
  major: EssentialDignity | null;
  domicile: boolean;
  exaltation: boolean;
  detriment: boolean;
  fall: boolean;
  /**
   * The planet is a triplicity lord of the element it stands in. The lord
   * of the chart's own sect and the participating lord always count; the
   * lord of the other sect counts only when the sect is unknown (no birth
   * time), where `inSect` is null.
   */
  triplicity: TriplicityRole | null;
  /** Whether the triplicity role fits the chart's sect; null when the role
   *  is the participating one, there is no role, or the sect is unknown. */
  inSect: boolean | null;
  term: boolean;
  face: boolean;
  /** No dignity of any of the five kinds. */
  peregrine: boolean;
  score: number;
}

/**
 * All five essential dignities of a classical planet at a longitude, with
 * the customary score; null for the moderns. `isDay` is the chart's sect
 * (Sun above the horizon); leave it undefined when the birth time is
 * unknown.
 */
export function essentialDignities(
  planet: Planet,
  longitude: number,
  options: { isDay?: boolean } = {},
): EssentialDignities | null {
  if (!isClassicalPlanet(planet)) return null;
  const lords = degreeLords(longitude);
  const sign = lords.sign;

  const domicile = lords.domicile === planet;
  const exaltation = EXALTATIONS[planet] === sign;
  const detriment = TRADITIONAL_RULERS[oppositeSign(sign)] === planet;
  const exaltSign = EXALTATIONS[planet];
  const fall = exaltSign !== undefined && oppositeSign(exaltSign) === sign;

  const roles: TriplicityRole[] = ["day", "night", "participating"];
  const held = roles.filter((r) => lords.triplicity[r] === planet);
  let triplicity: TriplicityRole | null = null;
  let inSect: boolean | null = null;
  if (held.length > 0) {
    const { isDay } = options;
    if (isDay === undefined) {
      triplicity = held[0];
    } else {
      const own: TriplicityRole = isDay ? "day" : "night";
      if (held.includes(own)) {
        triplicity = own;
        inSect = true;
      } else if (held.includes("participating")) {
        triplicity = "participating";
      } else {
        // Lord of the other sect only: named, but not counted.
        triplicity = held[0];
        inSect = false;
      }
    }
  }
  const triplicityCounts = triplicity !== null && inSect !== false;

  const term = lords.term.ruler === planet;
  const face = lords.decan.ruler === planet;
  const peregrine =
    !domicile && !exaltation && !triplicityCounts && !term && !face;

  let score = 0;
  if (domicile) score += DIGNITY_POINTS.domicile;
  if (exaltation) score += DIGNITY_POINTS.exaltation;
  if (triplicityCounts) score += DIGNITY_POINTS.triplicity;
  if (term) score += DIGNITY_POINTS.term;
  if (face) score += DIGNITY_POINTS.face;
  if (detriment) score += DIGNITY_POINTS.detriment;
  if (fall) score += DIGNITY_POINTS.fall;
  if (peregrine) score += DIGNITY_POINTS.peregrine;

  return {
    planet,
    lords,
    major: essentialDignity(planet, sign),
    domicile,
    exaltation,
    detriment,
    fall,
    triplicity,
    inSect,
    term,
    face,
    peregrine,
    score,
  };
}

export type SolarCondition = "cazimi" | "combust" | "under_beams";

/** Classical thresholds on ecliptic separation from the Sun. */
const CAZIMI_DEG = 17 / 60;
const COMBUST_DEG = 8.5;
const UNDER_BEAMS_DEG = 17;

/**
 * The planet's condition relative to the Sun by ecliptic separation:
 * cazimi ("in the heart", < 17′) protects, combustion (< 8.5°) burns,
 * under the beams (< 17°) obscures; null beyond that. Meaningless for the
 * Sun itself — callers gate.
 */
export function solarCondition(
  planetLon: number,
  sunLon: number,
): SolarCondition | null {
  const sep = separation(planetLon, sunLon);
  if (sep < CAZIMI_DEG) return "cazimi";
  if (sep < COMBUST_DEG) return "combust";
  if (sep < UNDER_BEAMS_DEG) return "under_beams";
  return null;
}
