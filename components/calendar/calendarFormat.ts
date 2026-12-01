/** Shared local-time formatters for the calendar views (SkyCalendar's
 *  DayDetail and the /calendar/[date] almanac render the same phrasing). */

import type { EclipseEvent } from "@astralsync/astro-core";
import type { UiLanguage } from "@/lib/appSettingsMeta";
import { formatDate, formatDateTime } from "@/lib/i18n/format";
import type { TFunction } from "@/lib/i18n/translate";
import { SIGN_NAMES } from "@/components/format";

export function timeOf(iso: string, lang: UiLanguage = "en"): string {
  return formatDateTime(lang, iso, { hour: "2-digit", minute: "2-digit" });
}

/** A short local "Dec 1, 14:05" stamp, for void-of-course spans. */
export function stampOf(iso: string, lang: UiLanguage = "en"): string {
  return formatDateTime(lang, iso, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function dayTitle(date: string, lang: UiLanguage = "en"): string {
  return formatDate(lang, `${date}T12:00:00`, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

/** "Total lunar eclipse", in the UI language. */
export function eclipseName(
  t: TFunction,
  e: Pick<EclipseEvent, "kind" | "type">,
): string {
  if (e.kind === "solar") {
    switch (e.type) {
      case "total":
        return t("Total solar eclipse");
      case "annular":
        return t("Annular solar eclipse");
      case "penumbral":
        return t("Penumbral solar eclipse");
      default:
        return t("Partial solar eclipse");
    }
  }
  switch (e.type) {
    case "total":
      return t("Total lunar eclipse");
    case "annular":
      return t("Annular lunar eclipse");
    case "penumbral":
      return t("Penumbral lunar eclipse");
    default:
      return t("Partial lunar eclipse");
  }
}

/** "Total lunar eclipse at 12° Pisces", in the UI language. */
export function eclipseText(
  t: TFunction,
  e: Pick<EclipseEvent, "kind" | "type" | "sign" | "degreeInSign">,
): string {
  const vars = {
    position: `${Math.floor(e.degreeInSign)}° ${t(SIGN_NAMES[e.sign])}`,
  };
  if (e.kind === "solar") {
    switch (e.type) {
      case "total":
        return t("Total solar eclipse at {position}", vars);
      case "annular":
        return t("Annular solar eclipse at {position}", vars);
      case "penumbral":
        return t("Penumbral solar eclipse at {position}", vars);
      default:
        return t("Partial solar eclipse at {position}", vars);
    }
  }
  switch (e.type) {
    case "total":
      return t("Total lunar eclipse at {position}", vars);
    case "annular":
      return t("Annular lunar eclipse at {position}", vars);
    case "penumbral":
      return t("Penumbral lunar eclipse at {position}", vars);
    default:
      return t("Partial lunar eclipse at {position}", vars);
  }
}
