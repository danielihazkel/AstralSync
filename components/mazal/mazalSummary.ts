import type { ClassicalPlanet, Uncertainty } from "@astralsync/hebrew-core";
import type { StoredHebrewGematria, StoredMazal } from "@/lib/view-types";
import {
  CLASSICAL_PLANET_LABELS,
  HEBREW_MONTH_LABELS,
  HEBREW_WEEKDAY_LABELS,
} from "@/components/format";
import type { UiLanguage } from "@/lib/appSettingsMeta";
import { makeT } from "@/lib/i18n/translate";

/**
 * Pure derivation of everything the Mazal summary card renders (English
 * chrome). Extracted from the panel so the render states are unit-testable
 * without a DOM: full chart, unknown-time suppression, after-sunset flip,
 * and the polar fallback all reduce to plain values here.
 */

export interface MazalSummary {
  /** Effective (sunset-adjusted) Hebrew date in traditional rendering. */
  dateDisplay: string;
  afterSunset: boolean;
  /**
   * The civil-daytime candidate when it differs from the effective date
   * (after-sunset flip) — shown alongside an ambiguity chip so both
   * candidate dates are visible. Null when the dates coincide.
   */
  alternateDate: string | null;
  monthLabel: string;
  /** astro-core sign key for the zodiac glyph. */
  sign: string;
  dayPlanet: ClassicalPlanet;
  dayPlanetLabel: string;
  /** Null when the hour is suppressed (unknown time / polar). */
  hourPlanet: ClassicalPlanet | null;
  hourLabel: string | null;
  seferLabel: string;
  dateGematria: { value: number; isMaster: boolean };
  /** Snapshot uncertainties, rendered as chips with the stored reasons. */
  chips: Uncertainty[];
}

function cap(s: string): string {
  return s[0].toUpperCase() + s.slice(1);
}

export function buildMazalSummary(
  mazal: StoredMazal,
  gematria: StoredHebrewGematria,
  lang: UiLanguage = "en",
): MazalSummary {
  const t = makeT(lang);
  const he = lang === "he";
  const { hebrewDate } = mazal;
  const effective = hebrewDate.effective;
  const hour = mazal.planetaryHour;
  const sefer = mazal.seferYetzirah;

  return {
    dateDisplay: effective.renderGematriya,
    afterSunset: hebrewDate.afterSunset,
    alternateDate: hebrewDate.afterSunset
      ? hebrewDate.civil.renderGematriya
      : null,
    monthLabel: `${he ? mazal.mazal.hebrew : cap(mazal.mazal.mazal)} — ${t(HEBREW_MONTH_LABELS[effective.monthKey])}`,
    sign: mazal.mazal.sign,
    dayPlanet: mazal.dayPlanet.planet,
    dayPlanetLabel: `${t(CLASSICAL_PLANET_LABELS[mazal.dayPlanet.planet])} — ${t(HEBREW_WEEKDAY_LABELS[mazal.dayPlanet.weekday])}`,
    hourPlanet: hour?.planet ?? null,
    hourLabel: hour
      ? hour.isDay
        ? t("{planet} — day hour {index} of 12", {
            planet: t(CLASSICAL_PLANET_LABELS[hour.planet]),
            index: hour.hourIndex,
          })
        : t("{planet} — night hour {index} of 12", {
            planet: t(CLASSICAL_PLANET_LABELS[hour.planet]),
            index: hour.hourIndex,
          })
      : null,
    seferLabel: t("{letter} ({name}) · Tribe of {tribe} · {faculty}", {
      letter: sefer.letter,
      name: t(cap(sefer.letterName)),
      tribe: he ? sefer.tribeHebrew : cap(sefer.tribe),
      faculty: he ? sefer.facultyHebrew : cap(sefer.faculty),
    }),
    dateGematria: {
      value: gematria.dateGematria.value,
      isMaster: gematria.dateGematria.isMaster,
    },
    chips: mazal.uncertainties,
  };
}

/**
 * Hebrew birthdays as all-day calendar events on their civil dates (each
 * begins at the previous sunset — said in the description, since an
 * all-day event cannot). The uid carries the civil date, so a re-export
 * updates rather than duplicates.
 */
export function hebrewBirthdayIcsEvents(
  birthdays: ReadonlyArray<{
    civil: { year: number; month: number; day: number };
    hebrew: string;
    age: number;
  }>,
  profileId: number,
  displayName: string,
  lang: UiLanguage = "en",
): Array<{ uid: string; summary: string; description: string; date: string }> {
  const t = makeT(lang);
  const pad = (n: number) => String(n).padStart(2, "0");
  return birthdays.map((b) => {
    const date = `${b.civil.year}-${pad(b.civil.month)}-${pad(b.civil.day)}`;
    return {
      uid: `hebrew-birthday-${profileId}-${date}`,
      summary: t("{name}'s Hebrew birthday ({age})", { name: displayName, age: b.age }),
      description: t("{date} — begins at sunset the evening before.", { date: b.hebrew }),
      date,
    };
  });
}
