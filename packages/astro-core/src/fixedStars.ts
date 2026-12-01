import * as Astronomy from "astronomy-engine";
import { norm360, separation } from "./angles";
import { signOf } from "./chart";
import type { Sign } from "./types";

/**
 * The fixed stars of the astrological tradition — the fifty-odd bright and
 * storied ones the old catalogues keep returning to (the four royal stars,
 * the Behenian stars, the rest of the first magnitude).
 *
 * Positions are the J2000 right ascension and declination of the IAU
 * Catalog of Star Names (IAU Working Group on Star Names, the 2022-04-04
 * edition), which also supplies the names, Hipparcos numbers and visual
 * magnitudes. They are carried to the true ecliptic of the date, so a star's
 * longitude moves with precession — about a degree in 72 years — the way
 * the tradition reckons it.
 *
 * Left out, knowingly: proper motion. It is under 0.01° a century for almost
 * every star here; the fast ones are Rigil Kentaurus (0.10° a century),
 * Arcturus (0.06°), Sirius and Procyon (0.04°). Against a conjunction orb of
 * a degree that does not change an answer for a lifetime either side of 2000.
 */

export type FixedStarId =
  | "algol"
  | "alcyone"
  | "aldebaran"
  | "rigel"
  | "bellatrix"
  | "capella"
  | "elnath"
  | "alnilam"
  | "betelgeuse"
  | "sirius"
  | "canopus"
  | "castor"
  | "pollux"
  | "procyon"
  | "alphard"
  | "regulus"
  | "denebola"
  | "vindemiatrix"
  | "spica"
  | "arcturus"
  | "alphecca"
  | "zubenelgenubi"
  | "zubeneschamali"
  | "unukalhai"
  | "antares"
  | "rasalhague"
  | "vega"
  | "altair"
  | "deneb_algedi"
  | "fomalhaut"
  | "deneb"
  | "achernar"
  | "markab"
  | "scheat"
  | "alpheratz"
  | "mirach"
  | "hamal"
  | "menkar"
  | "mirfak"
  | "alkaid"
  | "dubhe"
  | "polaris"
  | "acrux"
  | "rigil_kentaurus"
  | "hadar"
  | "sadalmelik"
  | "sadalsuud"
  | "algorab"
  | "nunki"
  | "rasalgethi"
  | "algenib"
  | "almach";

export interface FixedStar {
  id: FixedStarId;
  /** The IAU-approved proper name. */
  name: string;
  /** Bayer letter and constellation, e.g. "α Leo". */
  bayer: string;
  /** Hipparcos catalogue number. */
  hip: number;
  /** J2000 right ascension and declination, degrees. */
  ra: number;
  dec: number;
  /** Visual magnitude — smaller is brighter. */
  mag: number;
}

export const FIXED_STARS: readonly FixedStar[] = [
  { id: "algol", name: "Algol", bayer: "β Per", hip: 14576, ra: 47.042215, dec: 40.955648, mag: 2.09 },
  { id: "alcyone", name: "Alcyone", bayer: "η Tau", hip: 17702, ra: 56.871152, dec: 24.105136, mag: 2.85 },
  { id: "aldebaran", name: "Aldebaran", bayer: "α Tau", hip: 21421, ra: 68.980163, dec: 16.509302, mag: 0.87 },
  { id: "rigel", name: "Rigel", bayer: "β Ori", hip: 24436, ra: 78.634467, dec: -8.201638, mag: 0.18 },
  { id: "bellatrix", name: "Bellatrix", bayer: "γ Ori", hip: 25336, ra: 81.282764, dec: 6.349703, mag: 1.64 },
  { id: "capella", name: "Capella", bayer: "α Aur", hip: 24608, ra: 79.172328, dec: 45.997991, mag: 0.08 },
  { id: "elnath", name: "Elnath", bayer: "β Tau", hip: 25428, ra: 81.572971, dec: 28.607452, mag: 1.65 },
  { id: "alnilam", name: "Alnilam", bayer: "ε Ori", hip: 26311, ra: 84.053389, dec: -1.201919, mag: 1.69 },
  { id: "betelgeuse", name: "Betelgeuse", bayer: "α Ori", hip: 27989, ra: 88.792939, dec: 7.407064, mag: 0.45 },
  { id: "sirius", name: "Sirius", bayer: "α CMa", hip: 32349, ra: 101.287155, dec: -16.716116, mag: -1.45 },
  { id: "canopus", name: "Canopus", bayer: "α Car", hip: 30438, ra: 95.987958, dec: -52.695661, mag: -0.62 },
  { id: "castor", name: "Castor", bayer: "α Gem", hip: 36850, ra: 113.649428, dec: 31.888276, mag: 1.98 },
  { id: "pollux", name: "Pollux", bayer: "β Gem", hip: 37826, ra: 116.328958, dec: 28.026199, mag: 1.16 },
  { id: "procyon", name: "Procyon", bayer: "α CMi", hip: 37279, ra: 114.825493, dec: 5.224993, mag: 0.40 },
  { id: "alphard", name: "Alphard", bayer: "α Hya", hip: 46390, ra: 141.896847, dec: -8.658602, mag: 1.99 },
  { id: "regulus", name: "Regulus", bayer: "α Leo", hip: 49669, ra: 152.092962, dec: 11.967209, mag: 1.36 },
  { id: "denebola", name: "Denebola", bayer: "β Leo", hip: 57632, ra: 177.264910, dec: 14.572058, mag: 2.14 },
  { id: "vindemiatrix", name: "Vindemiatrix", bayer: "ε Vir", hip: 63608, ra: 195.544157, dec: 10.959149, mag: 2.85 },
  { id: "spica", name: "Spica", bayer: "α Vir", hip: 65474, ra: 201.298247, dec: -11.161319, mag: 0.98 },
  { id: "arcturus", name: "Arcturus", bayer: "α Boo", hip: 69673, ra: 213.915300, dec: 19.182409, mag: -0.05 },
  { id: "alphecca", name: "Alphecca", bayer: "α CrB", hip: 76267, ra: 233.671950, dec: 26.714693, mag: 2.22 },
  { id: "zubenelgenubi", name: "Zubenelgenubi", bayer: "α² Lib", hip: 72622, ra: 222.719638, dec: -16.041777, mag: 2.75 },
  { id: "zubeneschamali", name: "Zubeneschamali", bayer: "β Lib", hip: 74785, ra: 229.251724, dec: -9.382914, mag: 2.61 },
  { id: "unukalhai", name: "Unukalhai", bayer: "α Ser", hip: 77070, ra: 236.066976, dec: 6.425629, mag: 2.63 },
  { id: "antares", name: "Antares", bayer: "α Sco", hip: 80763, ra: 247.351915, dec: -26.432003, mag: 1.06 },
  { id: "rasalhague", name: "Rasalhague", bayer: "α Oph", hip: 86032, ra: 263.733627, dec: 12.560035, mag: 2.08 },
  { id: "vega", name: "Vega", bayer: "α Lyr", hip: 91262, ra: 279.234735, dec: 38.783689, mag: 0.03 },
  { id: "altair", name: "Altair", bayer: "α Aql", hip: 97649, ra: 297.695827, dec: 8.868321, mag: 0.76 },
  { id: "deneb_algedi", name: "Deneb Algedi", bayer: "δ Cap", hip: 107556, ra: 326.760184, dec: -16.127287, mag: 2.85 },
  { id: "fomalhaut", name: "Fomalhaut", bayer: "α PsA", hip: 113368, ra: 344.412693, dec: -29.622237, mag: 1.17 },
  { id: "deneb", name: "Deneb", bayer: "α Cyg", hip: 102098, ra: 310.357980, dec: 45.280339, mag: 1.25 },
  { id: "achernar", name: "Achernar", bayer: "α Eri", hip: 7588, ra: 24.428523, dec: -57.236753, mag: 0.45 },
  { id: "markab", name: "Markab", bayer: "α Peg", hip: 113963, ra: 346.190223, dec: 15.205267, mag: 2.49 },
  { id: "scheat", name: "Scheat", bayer: "β Peg", hip: 113881, ra: 345.943572, dec: 28.082785, mag: 2.44 },
  { id: "alpheratz", name: "Alpheratz", bayer: "α And", hip: 677, ra: 2.096916, dec: 29.090431, mag: 2.07 },
  { id: "mirach", name: "Mirach", bayer: "β And", hip: 5447, ra: 17.433013, dec: 35.620557, mag: 2.07 },
  { id: "hamal", name: "Hamal", bayer: "α Ari", hip: 9884, ra: 31.793357, dec: 23.462418, mag: 2.01 },
  { id: "menkar", name: "Menkar", bayer: "α Cet", hip: 14135, ra: 45.569885, dec: 4.089737, mag: 2.54 },
  { id: "mirfak", name: "Mirfak", bayer: "α Per", hip: 15863, ra: 51.080709, dec: 49.861179, mag: 1.79 },
  { id: "alkaid", name: "Alkaid", bayer: "η UMa", hip: 67301, ra: 206.885157, dec: 49.313267, mag: 1.85 },
  { id: "dubhe", name: "Dubhe", bayer: "α UMa", hip: 54061, ra: 165.931965, dec: 61.751035, mag: 1.81 },
  { id: "polaris", name: "Polaris", bayer: "α UMi", hip: 11767, ra: 37.954561, dec: 89.264109, mag: 2.13 },
  { id: "acrux", name: "Acrux", bayer: "α Cru", hip: 60718, ra: 186.649563, dec: -63.099093, mag: 1.33 },
  { id: "rigil_kentaurus", name: "Rigil Kentaurus", bayer: "α Cen", hip: 71683, ra: 219.902066, dec: -60.833975, mag: -0.01 },
  { id: "hadar", name: "Hadar", bayer: "β Cen", hip: 68702, ra: 210.955856, dec: -60.373035, mag: 0.61 },
  { id: "sadalmelik", name: "Sadalmelik", bayer: "α Aqr", hip: 109074, ra: 331.445983, dec: -0.319849, mag: 2.95 },
  { id: "sadalsuud", name: "Sadalsuud", bayer: "β Aqr", hip: 106278, ra: 322.889715, dec: -5.571176, mag: 2.90 },
  { id: "algorab", name: "Algorab", bayer: "δ Crv", hip: 60965, ra: 187.466063, dec: -16.515431, mag: 2.94 },
  { id: "nunki", name: "Nunki", bayer: "σ Sgr", hip: 92855, ra: 283.816360, dec: -26.296724, mag: 2.05 },
  { id: "rasalgethi", name: "Rasalgethi", bayer: "α¹ Her", hip: 84345, ra: 258.661910, dec: 14.390333, mag: 3.37 },
  { id: "algenib", name: "Algenib", bayer: "γ Peg", hip: 1067, ra: 3.308963, dec: 15.183594, mag: 2.83 },
  { id: "almach", name: "Almach", bayer: "γ And", hip: 9640, ra: 30.974804, dec: 42.329725, mag: 2.10 },
];

export interface FixedStarPosition {
  star: FixedStar;
  /** Tropical ecliptic longitude of date, degrees [0, 360). */
  longitude: number;
  /** Ecliptic latitude of date, degrees. */
  latitude: number;
  sign: Sign;
  degreeInSign: number;
}

/** Where one star stands on the ecliptic of a date. */
export function fixedStarPosition(star: FixedStar, utc: Date): FixedStarPosition {
  const time = Astronomy.MakeTime(utc);
  const eqj = Astronomy.VectorFromSphere(
    new Astronomy.Spherical(star.dec, star.ra, 1),
    time,
  );
  const ecl = Astronomy.SphereFromVector(
    Astronomy.RotateVector(Astronomy.Rotation_EQJ_ECT(time), eqj),
  );
  const longitude = norm360(ecl.lon);
  return {
    star,
    longitude,
    latitude: ecl.lat,
    sign: signOf(longitude),
    degreeInSign: longitude % 30,
  };
}

/** Every star of the catalogue at a date, in zodiacal order. */
export function fixedStarPositions(utc: Date): FixedStarPosition[] {
  return FIXED_STARS.map((s) => fixedStarPosition(s, utc)).sort(
    (a, b) => a.longitude - b.longitude,
  );
}

/** A conjunction counts within a degree; the first-magnitude stars — the
 *  ones that visibly dominate their part of the sky — get half a degree more. */
export const STAR_ORB = 1;
export const BRIGHT_STAR_ORB = 1.5;
export const BRIGHT_STAR_MAG = 1;

export function fixedStarOrb(star: FixedStar): number {
  return star.mag < BRIGHT_STAR_MAG ? BRIGHT_STAR_ORB : STAR_ORB;
}

export interface FixedStarContact<K extends string = string> {
  /** The chart point the star falls on. */
  target: K;
  star: FixedStar;
  /** The star's longitude at the date asked for. */
  longitude: number;
  /** Separation in longitude, degrees. */
  orb: number;
}

/**
 * The stars conjunct a set of chart points, by longitude — the traditional
 * reckoning, which ignores how far off the ecliptic a star lies. Sorted by
 * target order, then tightest first.
 */
export function fixedStarContacts<K extends string>(
  targets: ReadonlyArray<{ key: K; longitude: number }>,
  utc: Date,
): FixedStarContact<K>[] {
  const stars = fixedStarPositions(utc);
  const out: FixedStarContact<K>[] = [];
  for (const target of targets) {
    const hits: FixedStarContact<K>[] = [];
    for (const s of stars) {
      const orb = separation(target.longitude, s.longitude);
      if (orb <= fixedStarOrb(s.star)) {
        hits.push({ target: target.key, star: s.star, longitude: s.longitude, orb });
      }
    }
    hits.sort((a, b) => a.orb - b.orb);
    out.push(...hits);
  }
  return out;
}
