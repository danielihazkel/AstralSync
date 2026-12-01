"use client";

import { useState } from "react";
import type { HouseSystem } from "@astralsync/astro-core";
import type { ProfileData } from "@/lib/view-types";
import { HOUSE_SYSTEM_NAMES } from "@/components/format";
import { profileToInput } from "./profileToInput";
import styles from "./profile.module.css";
import { useRefreshView } from "@/components/view/useView";
import { useT } from "@/components/i18n/useT";

const SYSTEMS: HouseSystem[] = [
  "placidus",
  "whole_sign",
  "equal",
  "porphyry",
  "koch",
  "regiomontanus",
  "campanus",
  "alcabitius",
];

/**
 * Changing the house system recomputes once and writes a new snapshot
 * version (write-once rule) — the old version stays readable in the history.
 */
export default function HouseSystemSelector({
  profile,
  requestedSystem,
  actualSystem,
  fallbackApplied,
}: {
  profile: ProfileData;
  requestedSystem: HouseSystem;
  actualSystem: HouseSystem;
  fallbackApplied: boolean;
}) {
  const t = useT();
  const refreshView = useRefreshView();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function change(next: HouseSystem) {
    if (next === requestedSystem) return;
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/profiles/${profile.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(profileToInput(profile, next)),
    }).catch(() => null);
    setBusy(false);
    if (res?.ok) {
      refreshView();
      return;
    }
    if (res?.status === 409) {
      setError(
        t("This profile was changed elsewhere at the same time — reload and try again."),
      );
    } else {
      setError(t("Could not switch the house system."));
    }
  }

  return (
    <div className={styles.houseSystem}>
      <label className={styles.houseSystemLabel}>
        {t("House system")}
        <select
          value={requestedSystem}
          onChange={(e) => change(e.target.value as HouseSystem)}
          disabled={busy}
        >
          {SYSTEMS.map((s) => (
            <option key={s} value={s}>
              {t(HOUSE_SYSTEM_NAMES[s])}
            </option>
          ))}
        </select>
      </label>
      {busy && <span className={styles.hint}>{t("Recomputing…")}</span>}
      {fallbackApplied && (
        <span className={styles.hint}>
          {t("{requested} is undefined at this latitude — {actual} was used.", {
            requested: t(HOUSE_SYSTEM_NAMES[requestedSystem]),
            actual: t(HOUSE_SYSTEM_NAMES[actualSystem]),
          })}
        </span>
      )}
      <span className={styles.hint}>
        {t(
          "Switching creates a new chart version; earlier versions stay in the history below.",
        )}
      </span>
      {error && <span className={styles.selectorError}>{error}</span>}
    </div>
  );
}
