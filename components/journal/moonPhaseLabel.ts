import type { TFunction } from "@/lib/i18n/translate";

/**
 * Display name for one of lib/moonPhase.ts's English phase names, which
 * double as stable keys (statistics buckets, content keys) and so stay
 * English in data. Unknown names pass through unchanged.
 */
export function moonPhaseLabel(t: TFunction, name: string): string {
  switch (name) {
    case "New Moon":
      return t("New Moon");
    case "Waxing Crescent":
      return t("Waxing Crescent");
    case "First Quarter":
      return t("First Quarter");
    case "Waxing Gibbous":
      return t("Waxing Gibbous");
    case "Full Moon":
      return t("Full Moon");
    case "Waning Gibbous":
      return t("Waning Gibbous");
    case "Third Quarter":
      return t("Third Quarter");
    case "Waning Crescent":
      return t("Waning Crescent");
    default:
      return name;
  }
}
