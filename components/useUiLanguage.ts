"use client";

import { useSyncExternalStore } from "react";
import type { UiLanguage } from "@/lib/appSettingsMeta";
import {
  LANGUAGE_CHANGE_EVENT,
  LANGUAGE_STORAGE_KEY,
  loadLanguagePreference,
} from "@/lib/languageSettings";

function subscribe(onChange: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === LANGUAGE_STORAGE_KEY) onChange();
  };
  window.addEventListener(LANGUAGE_CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(LANGUAGE_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** The installation language as this browser last saw it ("en" on the
 *  server render, then the stored value after hydration). */
export function useUiLanguage(): UiLanguage {
  return useSyncExternalStore(subscribe, loadLanguagePreference, () => "en");
}
