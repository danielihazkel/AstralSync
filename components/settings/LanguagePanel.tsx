"use client";

import { useEffect, useState } from "react";
import type { UiLanguage } from "@/lib/appSettingsMeta";
import {
  loadLanguagePreference,
  saveLanguagePreference,
} from "@/lib/languageSettings";
import styles from "./settings.module.css";

const OPTIONS: Array<{ value: UiLanguage; label: string; native: string }> = [
  { value: "en", label: "English", native: "English" },
  { value: "he", label: "Hebrew", native: "עברית" },
];

/**
 * The installation language. Saved on the server (generation routes read
 * it to choose the language of readings, forecasts and chat) and mirrored
 * in this browser so pages can lay text out before any request.
 */
export default function LanguagePanel() {
  const [lang, setLang] = useState<UiLanguage>(() => loadLanguagePreference());
  const [error, setError] = useState(false);

  // The server copy wins: another browser may have changed it.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/settings/language")
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { language?: UiLanguage } | null) => {
        if (cancelled || !json?.language) return;
        setLang(json.language);
        if (json.language !== loadLanguagePreference()) {
          saveLanguagePreference(json.language);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  async function change(next: UiLanguage) {
    const previous = lang;
    setLang(next);
    setError(false);
    const res = await fetch("/api/settings/language", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ language: next }),
    }).catch(() => null);
    if (!res?.ok) {
      setLang(previous);
      setError(true);
      return;
    }
    saveLanguagePreference(next);
  }

  return (
    <div>
      <div className={styles.fields} role="radiogroup" aria-label="Language">
        {OPTIONS.map((o) => (
          <label key={o.value} className={styles.field}>
            <input
              type="radio"
              name="language"
              value={o.value}
              checked={lang === o.value}
              onChange={() => change(o.value)}
            />{" "}
            <span lang={o.value}>{o.native}</span>
            {o.native !== o.label && <span> ({o.label})</span>}
          </label>
        ))}
      </div>
      {error && (
        <p className={styles.statusError} role="alert">
          Couldn&rsquo;t save the language.
        </p>
      )}
      <p className={styles.note}>
        AI readings, forecasts and chat are written in this language. Text
        already generated in another language stays available when you switch
        back.
      </p>
    </div>
  );
}
