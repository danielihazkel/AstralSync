"use client";

import { useState } from "react";
import Link from "next/link";
import ForecastCard, { type ForecastKind } from "./ForecastCard";
import { useT } from "@/components/i18n/useT";
import type { TFunction } from "@/lib/i18n/translate";
import styles from "./forecast.module.css";

const KINDS: ForecastKind[] = ["day", "week", "month"];

function kindLabel(t: TFunction, kind: ForecastKind): string {
  if (kind === "day") return t("Day");
  if (kind === "week") return t("Week");
  return t("Month");
}

/**
 * The Forecast tab: the day, week or month computed from the ephemeris,
 * plus an optional cached AI forecast, one card per mode —
 * Western transits and the Hebrew calendar, both read against the natal
 * charts. Weeks run Sunday–Saturday in both modes; the Western month is the
 * civil month while the Hebrew month follows the Hebrew calendar, so the
 * two cards may label different date ranges under the Month view.
 */
export default function ForecastPanel({
  profileId,
  llmEnabled,
  hebrewAvailable,
}: {
  profileId: number;
  llmEnabled: boolean;
  hebrewAvailable: boolean;
}) {
  const t = useT();
  const [kind, setKind] = useState<ForecastKind>("day");

  return (
    <div className={styles.panel}>
      {!llmEnabled && (
        <p className={styles.notice} role="note">
          {t(
            "AI forecasts are switched off on this install, so each card shows the period computed from the ephemeris: the Moon’s signs, sky events and the strongest contacts to your chart. To add AI-written forecasts, choose a provider and add your API key in",
          )}{" "}
          <Link href="/settings#ai">{t("Settings")}</Link>.
        </p>
      )}
      <div
        className={styles.switcher}
        role="group"
        aria-label={t("Forecast period")}
      >
        {KINDS.map((k) => (
          <button
            key={k}
            className={kind === k ? styles.switchActive : styles.switch}
            aria-pressed={kind === k}
            onClick={() => setKind(k)}
          >
            {kindLabel(t, k)}
          </button>
        ))}
      </div>

      <ForecastCard
        profileId={profileId}
        mode="western"
        kind={kind}
        llmEnabled={llmEnabled}
        heading={t("Western transits")}
      />

      {hebrewAvailable ? (
        <>
          <ForecastCard
            profileId={profileId}
            mode="hebrew"
            kind={kind}
            llmEnabled={llmEnabled}
            heading={t("Hebrew (Mazal)")}
          />
          <p className={styles.muted}>
            {t(
              "Hebrew dates use the daytime mapping — after sunset the next Hebrew day has already begun.",
            )}
          </p>
        </>
      ) : (
        <p className={styles.notice}>
          {t(
            "This chart version has no Hebrew (Mazal) snapshot, so no Hebrew forecast is available.",
          )}
        </p>
      )}
    </div>
  );
}
