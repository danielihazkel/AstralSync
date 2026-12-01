"use client";

import { useMemo } from "react";
import { useUiLanguage } from "@/components/useUiLanguage";
import { makeT, type TFunction } from "@/lib/i18n/translate";

/** The translator for the current UI language (see lib/i18n/translate.ts). */
export function useT(): TFunction {
  const lang = useUiLanguage();
  return useMemo(() => makeT(lang), [lang]);
}
