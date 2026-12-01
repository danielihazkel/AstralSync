import { isUiLanguage, type UiLanguage } from "./appSettingsMeta";

/**
 * Browser-side mirror of the installation language (`ui.language` in the
 * app_setting table — lib/appSettings.ts is the source of truth, because
 * generation routes must read it). The mirror exists so pages can pick the
 * text direction before any request: the language of a streamed answer,
 * and (with the Hebrew UI) <html lang dir> before first paint.
 */

export const LANGUAGE_STORAGE_KEY = "settings.language";

/** Same-tab change signal, like THEME_CHANGE_EVENT. */
export const LANGUAGE_CHANGE_EVENT = "astralsync:languagechange";

export function loadLanguagePreference(): UiLanguage {
  try {
    const raw = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return isUiLanguage(raw) ? raw : "en";
  } catch {
    return "en";
  }
}

export function saveLanguagePreference(lang: UiLanguage): void {
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // Blocked storage: the server copy still governs generation.
  }
  try {
    window.dispatchEvent(new Event(LANGUAGE_CHANGE_EVENT));
  } catch {
    // Non-browser environment.
  }
}

/** `lang`/`dir` attributes for a block of AI text written in `lang`. */
export function textDirection(lang: string | null | undefined): {
  lang: UiLanguage;
  dir: "rtl" | "ltr";
} {
  return lang === "he" ? { lang: "he", dir: "rtl" } : { lang: "en", dir: "ltr" };
}
