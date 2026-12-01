import type { AspectType, Planet } from "@astralsync/astro-core";
import { personalDay, personalMonth, personalYear } from "@astralsync/numero-core";
import { getEntry, type ContentIndex } from "./content";
import type { CivilDate, WesternPeriodSummary } from "./forecast";
import type { WindowProse } from "./forecastSky";
import type { JournalMood } from "./journalMeta";

/**
 * "Your day": what the first screen says about the user's own chart today —
 * the transits touching it (with the library's text where a transit entry
 * exists), the personal day, month and year numbers, the stored AI forecast
 * for the day if one was generated, and today's journal note.
 *
 * Nothing here is new astrology: it gathers what the Transits, Forecast,
 * Numerology and Journal tabs already compute, for the one profile marked
 * "this is me". Pure — the home view loader (lib/views/homePage.ts) does the
 * reading and hands the pieces in.
 */

/** How many contacts the card lists; the Transits tab has the rest. */
export const MY_DAY_TRANSITS = 5;

export interface MyDayTransit {
  /** Transiting planet. */
  a: Planet;
  /** Natal planet. */
  b: Planet;
  type: AspectType;
  /** Orb at local noon, in degrees. */
  orb: number;
  /** The transit entry for this contact, when the library has one. */
  prose: { title: string; bodyMd: string } | null;
}

export interface MyDayNumber {
  value: number;
  isMaster: boolean;
}

export interface MyDay {
  profileId: number;
  displayName: string;
  /** The civil day described, "YYYY-MM-DD" (the browser's today). */
  date: string;
  /** The Moon's natal position is a noon estimate: contacts to it are
   *  approximate. */
  moonUncertain: boolean;
  transits: MyDayTransit[];
  /** All contacts in orb today, including the ones not listed. */
  transitCount: number;
  numerology: {
    day: MyDayNumber;
    month: MyDayNumber;
    year: MyDayNumber;
    /** The personal year's entry. */
    yearProse: { title: string; bodyMd: string } | null;
  };
  /** The AI forecast stored for this day, if one was generated. */
  forecast: { bodyMd: string } | null;
  /** Whether a language model is configured (the card offers to generate). */
  llmEnabled: boolean;
  /** Today's journal note for this profile, newest if there are several. */
  note: { id: number; bodyMd: string; mood: JournalMood | null } | null;
}

/** "YYYY-MM-DD" → civil date; null when it isn't one. */
export function parseCivilDate(raw: string | null | undefined): CivilDate | null {
  if (!raw) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (!m) return null;
  const date = { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
  const check = new Date(Date.UTC(date.year, date.month - 1, date.day));
  return check.getUTCFullYear() === date.year &&
    check.getUTCMonth() === date.month - 1 &&
    check.getUTCDate() === date.day
    ? date
    : null;
}

/** The tightest contacts of a day summary, each with its transit text. */
export function topTransits(
  summary: Pick<WesternPeriodSummary, "topAspects">,
  prose: readonly (WindowProse | null)[],
  limit: number = MY_DAY_TRANSITS,
): MyDayTransit[] {
  return summary.topAspects
    .map((w, i) => ({
      a: w.a,
      b: w.b,
      type: w.type,
      orb: w.minOrb,
      prose: prose[i] ? { title: prose[i]!.title, bodyMd: prose[i]!.bodyMd } : null,
    }))
    .sort((x, y) => x.orb - y.orb)
    .slice(0, limit);
}

/** The three personal numbers for a civil day, and the year's entry. */
export function numerologyOfDay(
  birthDate: string,
  today: CivilDate,
  index: ContentIndex,
): MyDay["numerology"] {
  const [, month, day] = birthDate.split("-").map(Number);
  const birth = { month, day };
  const lean = (n: { value: number; isMaster: boolean }): MyDayNumber => ({
    value: n.value,
    isMaster: n.isMaster,
  });
  const year = personalYear(birth, today.year);
  const entry = getEntry(index, `personal_year/${year.value}`);
  return {
    day: lean(personalDay(birth, today.year, today.month, today.day)),
    month: lean(personalMonth(birth, today.year, today.month)),
    year: lean(year),
    yearProse: entry ? { title: entry.title, bodyMd: entry.bodyMd } : null,
  };
}

/** Assemble the card's data from the pieces the loader read. */
export function buildMyDay(args: {
  profile: { id: number; displayName: string; birthDate: string };
  today: CivilDate;
  date: string;
  summary: WesternPeriodSummary;
  prose: readonly (WindowProse | null)[];
  index: ContentIndex;
  forecastBodyMd: string | null;
  llmEnabled: boolean;
  notes: ReadonlyArray<{ id: number; bodyMd: string; mood: JournalMood | null }>;
}): MyDay {
  return {
    profileId: args.profile.id,
    displayName: args.profile.displayName,
    date: args.date,
    moonUncertain: args.summary.natal.moonUncertain,
    transits: topTransits(args.summary, args.prose),
    transitCount: args.summary.topAspects.length,
    numerology: numerologyOfDay(args.profile.birthDate, args.today, args.index),
    forecast: args.forecastBodyMd === null ? null : { bodyMd: args.forecastBodyMd },
    llmEnabled: args.llmEnabled,
    note: args.notes[0]
      ? { id: args.notes[0].id, bodyMd: args.notes[0].bodyMd, mood: args.notes[0].mood }
      : null,
  };
}
