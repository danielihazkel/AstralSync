"use client";

import { useEffect, useState } from "react";
import { AYANAMSAS, type Ayanamsa } from "@astralsync/astro-core";
import { AYANAMSA_NAMES } from "@/components/chart/ZodiacNote";
import { useT } from "@/components/i18n/useT";
import { DEFAULT_ZODIAC, ZODIACS, type Zodiac, type ZodiacSettings } from "@/lib/zodiac";
import styles from "./settings.module.css";

const ZODIAC_LABELS: Record<Zodiac, string> = {
  tropical: "Tropical — counted from the spring equinox",
  sidereal: "Sidereal — counted from the stars",
};

/**
 * Which zodiac charts are shown in. Saved with the installation (the
 * loaders that build a profile's Chart and Reading read it), and only a way
 * of reading: stored charts are never recomputed, so switching is instant
 * and switching back loses nothing.
 */
export default function ZodiacPanel() {
  const t = useT();
  const [settings, setSettings] = useState<ZodiacSettings>(DEFAULT_ZODIAC);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/settings/chart")
      .then((r) => (r.ok ? r.json() : null))
      .then((json: ZodiacSettings | null) => {
        if (!cancelled && json) setSettings(json);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  async function change(next: ZodiacSettings) {
    const previous = settings;
    setSettings(next);
    setError(false);
    const res = await fetch("/api/settings/chart", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(next),
    }).catch(() => null);
    if (!res?.ok) {
      setSettings(previous);
      setError(true);
    }
  }

  return (
    <div>
      <div className={styles.fields} role="radiogroup" aria-label={t("Zodiac")}>
        {ZODIACS.map((z) => (
          <label key={z} className={styles.field}>
            <input
              type="radio"
              name="zodiac"
              value={z}
              checked={settings.zodiac === z}
              onChange={() => void change({ ...settings, zodiac: z })}
            />{" "}
            {t(ZODIAC_LABELS[z])}
          </label>
        ))}
      </div>
      {settings.zodiac === "sidereal" && (
        <label className={styles.field}>
          {t("Ayanamsa")}{" "}
          <select
            value={settings.ayanamsa}
            onChange={(e) =>
              void change({ ...settings, ayanamsa: e.target.value as Ayanamsa })
            }
          >
            {AYANAMSAS.map((a) => (
              <option key={a} value={a}>
                {t(AYANAMSA_NAMES[a])}
              </option>
            ))}
          </select>
        </label>
      )}
      {error && (
        <p className={styles.statusError} role="alert">
          {t("Couldn’t save the zodiac.")}
        </p>
      )}
      <p className={styles.note}>
        {t(
          "The sidereal zodiac moves every position back by the ayanamsa — about 24° today — and adds the nakshatras. It applies to a profile’s Chart and Reading and to the AI reading; transits, cycles, forecasts and the calendar stay tropical and say so.",
        )}
      </p>
    </div>
  );
}
