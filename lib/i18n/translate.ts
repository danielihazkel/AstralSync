import type { UiLanguage } from "../appSettingsMeta";
import { HE } from "./he";

/**
 * UI translation. The English text is the key: `t("Generate AI reading")`
 * reads naturally at the call site, needs no key catalogue, and falls back
 * to itself when a Hebrew entry is missing — an untranslated string shows
 * in English instead of breaking. `lib/i18n/i18n.test.ts` scans the source
 * for every literal `t("…")` call and fails when Hebrew lacks one.
 *
 * Placeholders are `{name}`; values are substituted after lookup, so the
 * Hebrew entry carries the same `{name}` tokens in its own word order.
 * Strings whose wording depends on a count take `{ count }` and may have
 * `"…|one"` / `"…|other"` entries (see `tn`).
 *
 * Client-safe and pure: no React, no storage.
 */

export type Vars = Record<string, string | number>;

const DICTIONARIES: Record<UiLanguage, Readonly<Record<string, string>> | null> = {
  en: null,
  he: HE,
};

function substitute(text: string, vars?: Vars): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in vars ? String(vars[name]) : whole,
  );
}

/** Translate `en` into `lang` and fill its placeholders. */
export function translate(lang: UiLanguage, en: string, vars?: Vars): string {
  const dict = DICTIONARIES[lang];
  const text = dict?.[en] ?? en;
  return substitute(text, vars);
}

/**
 * Count-dependent text. `one` is the English singular form and the lookup
 * key for both forms (`"<one>|one"` / `"<one>|other"` in a dictionary);
 * English picks `one` or `other` itself.
 */
export function translateCount(
  lang: UiLanguage,
  count: number,
  one: string,
  other: string,
  vars?: Vars,
): string {
  const rule = new Intl.PluralRules(lang === "he" ? "he" : "en").select(count);
  const form = rule === "one" ? "one" : "other";
  const all = { count, ...vars };
  const dict = DICTIONARIES[lang];
  if (dict) {
    const hit = dict[`${one}|${form}`] ?? dict[`${one}|other`];
    if (hit) return substitute(hit, all);
  }
  return substitute(form === "one" ? one : other, all);
}

export type TFunction = ((en: string, vars?: Vars) => string) & {
  /** Count-dependent text — see translateCount. */
  n: (count: number, one: string, other: string, vars?: Vars) => string;
  lang: UiLanguage;
};

export function makeT(lang: UiLanguage): TFunction {
  const t = ((en: string, vars?: Vars) => translate(lang, en, vars)) as TFunction;
  t.n = (count, one, other, vars) => translateCount(lang, count, one, other, vars);
  t.lang = lang;
  return t;
}

/** BCP 47 locale for Intl formatting. */
export function intlLocale(lang: UiLanguage): string {
  return lang === "he" ? "he-IL" : "en-US";
}
