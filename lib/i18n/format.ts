import type { UiLanguage } from "../appSettingsMeta";
import { intlLocale } from "./translate";

/**
 * Locale-aware display formatting for the UI — the one place dates and
 * numbers pick a locale, so Hebrew renders "1 בדצמבר 2026" and English
 * "December 1, 2026" from the same call. Computation code that parses or
 * keys by date (en-CA ISO tricks in lib/today.ts, lib/wallTime.ts) must
 * NOT use these.
 */

type DateInput = Date | string | number;

function toDate(d: DateInput): Date {
  return d instanceof Date ? d : new Date(d);
}

/** A civil "YYYY-MM-DD" (no time zone) as a Date at UTC midnight. */
export function civilDate(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatDate(
  lang: UiLanguage,
  d: DateInput,
  opts: Intl.DateTimeFormatOptions = { dateStyle: "long" },
): string {
  return new Intl.DateTimeFormat(intlLocale(lang), opts).format(toDate(d));
}

/** A civil "YYYY-MM-DD" date, formatted without any time-zone shift. */
export function formatCivilDate(
  lang: UiLanguage,
  ymd: string,
  opts: Intl.DateTimeFormatOptions = { dateStyle: "long" },
): string {
  return formatDate(lang, civilDate(ymd), { ...opts, timeZone: "UTC" });
}

export function formatDateTime(
  lang: UiLanguage,
  d: DateInput,
  opts: Intl.DateTimeFormatOptions = { dateStyle: "medium", timeStyle: "short" },
): string {
  return new Intl.DateTimeFormat(intlLocale(lang), opts).format(toDate(d));
}

export function formatNumber(
  lang: UiLanguage,
  n: number,
  opts?: Intl.NumberFormatOptions,
): string {
  return new Intl.NumberFormat(intlLocale(lang), opts).format(n);
}

/** Month names for the locale (January… / ינואר…), 1-based index 1..12. */
export function monthName(
  lang: UiLanguage,
  month: number,
  style: "long" | "short" = "long",
): string {
  return new Intl.DateTimeFormat(intlLocale(lang), {
    month: style,
    timeZone: "UTC",
  }).format(new Date(Date.UTC(2000, month - 1, 1)));
}
