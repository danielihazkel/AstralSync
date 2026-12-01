import type { TFunction } from "@/lib/i18n/translate";

/** "Total solar eclipse at 12°04′ Aries" — one literal key per kind × type.
 *  Shared by the calendar views and the calendar-file exports, so an
 *  imported event is named exactly as the app names it. */
export function eclipseLabel(
  kind: "solar" | "lunar",
  type: "total" | "partial" | "annular" | "penumbral",
  position: string,
  t: TFunction,
): string {
  const vars = { position };
  if (kind === "solar") {
    switch (type) {
      case "total":
        return t("Total solar eclipse at {position}", vars);
      case "partial":
        return t("Partial solar eclipse at {position}", vars);
      case "annular":
        return t("Annular solar eclipse at {position}", vars);
      case "penumbral":
        return t("Penumbral solar eclipse at {position}", vars);
    }
  }
  switch (type) {
    case "total":
      return t("Total lunar eclipse at {position}", vars);
    case "partial":
      return t("Partial lunar eclipse at {position}", vars);
    case "annular":
      return t("Annular lunar eclipse at {position}", vars);
    case "penumbral":
      return t("Penumbral lunar eclipse at {position}", vars);
  }
}
