"use client";

import { useT } from "@/components/i18n/useT";
import type { TFunction } from "@/lib/i18n/translate";
import styles from "./chart.module.css";

/**
 * The engine's stored uncertainty reasons (astro-core chart.ts) are a fixed
 * English set; show them in the UI language, passing anything unknown
 * (an older snapshot's wording) through unchanged.
 */
export function uncertaintyReason(reason: string, t: TFunction): string {
  switch (reason) {
    case "Placidus is undefined at this latitude; Whole Sign houses were used instead.":
      return t(
        "Placidus is undefined at this latitude; Whole Sign houses were used instead.",
      );
    case "Birth time unknown: the Ascendant cannot be computed.":
      return t("Birth time unknown: the Ascendant cannot be computed.");
    case "Birth time unknown: house placements cannot be computed.":
      return t("Birth time unknown: house placements cannot be computed.");
    case "Birth time unknown and the noon Moon is near a sign boundary: the Moon sign is uncertain.":
      return t(
        "Birth time unknown and the noon Moon is near a sign boundary: the Moon sign is uncertain.",
      );
    case "Birth time approximate: the Ascendant moves ~1° every 4 minutes.":
      return t(
        "Birth time approximate: the Ascendant moves ~1° every 4 minutes.",
      );
    case "Birth time approximate: house placements may shift.":
      return t("Birth time approximate: house placements may shift.");
    case "Birth time approximate and the Moon is near a sign boundary: the Moon sign is uncertain.":
      return t(
        "Birth time approximate and the Moon is near a sign boundary: the Moon sign is uncertain.",
      );
    default:
      return reason;
  }
}

/**
 * Amber badge marking a time-sensitive value as uncertain. The reason text
 * comes from the stored snapshot's `uncertainties` — the machine-readable
 * explanation the engine recorded at compute time.
 */
export default function UncertaintyBadge({ reason }: { reason: string }) {
  const t = useT();
  const text = uncertaintyReason(reason, t);
  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- focusable on purpose: keyboard users need focus to reach the title tooltip / screen-reader text
    <span className={styles.uncertainBadge} title={text} tabIndex={0}>
      <span aria-hidden="true">?</span>
      <span className={styles.srOnly}>{t("Uncertain: {reason}", { reason: text })}</span>
    </span>
  );
}
