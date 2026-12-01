"use client";

import { useEffect } from "react";
import { useUiLanguage } from "@/components/useUiLanguage";
import { isUiLanguage } from "@/lib/appSettingsMeta";
import {
  loadLanguagePreference,
  saveLanguagePreference,
} from "@/lib/languageSettings";

/**
 * Layout-mounted: keeps <html lang dir> in step with the language setting
 * (LocaleScript sets it before first paint; this follows later changes),
 * and adopts the server's copy of the setting once per load — it governs
 * the AI's language, so a browser that never saw the Settings page still
 * lays the app out in the right language.
 */
export default function LocaleSync() {
  const lang = useUiLanguage();

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === "he" ? "rtl" : "ltr";
  }, [lang]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/settings/language", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { language?: unknown } | null) => {
        if (cancelled || !isUiLanguage(json?.language)) return;
        if (json.language !== loadLanguagePreference()) {
          saveLanguagePreference(json.language);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}

/** Inline, render-blocking: <html lang dir> from the stored language before
 *  first paint, like ThemeScript. Keep the key in step with
 *  lib/languageSettings.ts. */
const BOOTSTRAP = `(function () {
  try {
    if (localStorage.getItem("settings.language") === "he") {
      document.documentElement.lang = "he";
      document.documentElement.dir = "rtl";
    }
  } catch (e) {}
})();`;

export function LocaleScript() {
  return <script dangerouslySetInnerHTML={{ __html: BOOTSTRAP }} />;
}
