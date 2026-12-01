import * as Astronomy from "astronomy-engine";
import { norm360 } from "./angles";

/**
 * The sidereal zodiac: the same twelve thirty-degree signs, counted from a
 * point fixed among the stars instead of from the spring equinox. The gap
 * between the two zero points is the ayanamsa; precession widens it by about
 * a degree every 72 years, and the schools differ on where the fixed point
 * is.
 *
 * Each ayanamsa is defined the way the Swiss Ephemeris defines it — an
 * epoch and the mean ayanamsa at that epoch (sweph.h, `ayanamsa[]`):
 *
 *   Lahiri        JD 2435553.5 (21 March 1956), 23.250182778° − 0.004658035°
 *                 — the Indian Calendar Reform Committee's value, the
 *                 subtracted term being nutation
 *   Fagan/Bradley JD 2433282.42346 (B1950.0), 24.042044444°
 *   Krishnamurti  JD 2415020.0 (J1900), 360° − 337.636111°
 *
 * From there the zero point is carried as a fixed direction in space: its
 * longitude on the ecliptic of any date is the ayanamsa of that date. That
 * longitude is taken on the true ecliptic — the same one the planets'
 * tropical longitudes are measured on — so subtracting it leaves sidereal
 * positions free of nutation. The published "mean" ayanamsa differs from it
 * by the nutation in longitude, at most 17″.
 */

export type Ayanamsa = "lahiri" | "fagan_bradley" | "krishnamurti";

export const AYANAMSAS: readonly Ayanamsa[] = ["lahiri", "fagan_bradley", "krishnamurti"];

/** Epoch (Julian day, Terrestrial Time) and mean ayanamsa there, degrees. */
const DEFINITIONS: Record<Ayanamsa, { jd: number; mean: number }> = {
  lahiri: { jd: 2_435_553.5, mean: 23.250182778 - 0.004658035 },
  fagan_bradley: { jd: 2_433_282.42346, mean: 24.042044444 },
  krishnamurti: { jd: 2_415_020.0, mean: 360 - 337.636111 },
};

const J2000_JD = 2_451_545.0;
const DEG = Math.PI / 180;

/** The zero point of each sidereal zodiac as a fixed J2000 direction. */
const zeroPoints = new Map<Ayanamsa, Astronomy.Vector>();

function zeroPoint(kind: Ayanamsa): Astronomy.Vector {
  const cached = zeroPoints.get(kind);
  if (cached) return cached;
  const def = DEFINITIONS[kind];
  const epoch = Astronomy.AstroTime.FromTerrestrialTime(def.jd - J2000_JD);
  // Mean longitude at the epoch → true longitude of that date.
  const lon = (def.mean + Astronomy.e_tilt(epoch).dpsi / 3600) * DEG;
  const onEcliptic = new Astronomy.Vector(Math.cos(lon), Math.sin(lon), 0, epoch);
  const fixed = Astronomy.RotateVector(Astronomy.Rotation_ECT_EQJ(epoch), onEcliptic);
  zeroPoints.set(kind, fixed);
  return fixed;
}

/**
 * The ayanamsa at a date, in degrees: what to subtract from a tropical
 * longitude of that date to get the sidereal one.
 */
export function ayanamsa(kind: Ayanamsa, utc: Date): number {
  const time = Astronomy.MakeTime(utc);
  const ecl = Astronomy.SphereFromVector(
    Astronomy.RotateVector(Astronomy.Rotation_EQJ_ECT(time), zeroPoint(kind)),
  );
  return norm360(ecl.lon);
}

/** A tropical longitude of date, re-counted from the sidereal zero point. */
export function toSiderealLongitude(longitude: number, kind: Ayanamsa, utc: Date): number {
  return norm360(longitude - ayanamsa(kind, utc));
}
