import { prisma } from "@/lib/db";
import {
  isLlmProvider,
  isUiLanguage,
  type AiSettings,
  type PublicAiSettings,
  type UiLanguage,
} from "./appSettingsMeta";

/**
 * Installation-level settings stored in the `app_setting` table: the AI
 * provider/model/key chosen on the Settings page, and the UI + AI language.
 *
 * Unlike the per-browser preferences (lib/chartSettings.ts and friends),
 * these must be readable where generation happens — the API routes — so
 * they live in the database. In the offline mobile build that database is
 * the on-device store, so the same code serves both targets.
 *
 * The API key is stored as entered (plaintext, local database only) and
 * NEVER leaves this module's callers in full: the public view exposes only
 * whether a key is set and its last four characters, and no export or
 * settings bundle includes it.
 */

export {
  DEFAULT_MODEL,
  LLM_PROVIDERS,
  SUGGESTED_MODELS,
  UI_LANGUAGES,
  isUiLanguage,
  type AiSettings,
  type LlmProvider,
  type PublicAiSettings,
  type UiLanguage,
} from "./appSettingsMeta";

import { DEFAULT_ZODIAC, isAyanamsa, isZodiac, type ZodiacSettings } from "./zodiac";
import { parsePrices, type ModelPrice } from "./llmPrices";
import { addUsage, parseLedger, type UsageEvent, type UsageLedger } from "./llmUsage";

const KEY = {
  provider: "llm.provider",
  model: "llm.model",
  apiKey: "llm.apiKey",
  baseUrl: "llm.baseUrl",
  language: "ui.language",
  zodiac: "chart.zodiac",
  ayanamsa: "chart.ayanamsa",
  usage: "llm.usage",
  prices: "llm.prices",
} as const;

async function readAll(): Promise<Map<string, string>> {
  const rows = await prisma.appSetting.findMany();
  return new Map(rows.map((r) => [r.key, r.value]));
}

/**
 * The AI settings saved in the app, or null when the provider was never
 * chosen there — callers then fall back to the READING_LLM environment.
 */
export async function loadAiSettings(): Promise<AiSettings | null> {
  const all = await readAll();
  const provider = all.get(KEY.provider);
  if (!isLlmProvider(provider)) return null;
  return {
    provider,
    model: all.get(KEY.model) ?? "",
    apiKey: all.get(KEY.apiKey) ?? "",
    baseUrl: all.get(KEY.baseUrl) ?? "",
  };
}

export function toPublicAiSettings(s: AiSettings | null): PublicAiSettings {
  if (!s) return { provider: null, model: "", hasKey: false, baseUrl: "", keyHint: null };
  return {
    provider: s.provider,
    model: s.model,
    hasKey: s.apiKey !== "",
    baseUrl: s.baseUrl,
    keyHint: s.apiKey.length >= 8 ? s.apiKey.slice(-4) : null,
  };
}

async function put(key: string, value: string): Promise<void> {
  await prisma.appSetting.upsert({
    where: { key },
    create: { key, value },
    update: { value },
  });
}

async function remove(key: string): Promise<void> {
  await prisma.appSetting.deleteMany({ where: { key } });
}

/**
 * Save provider + model, and the key when given: `undefined` keeps the
 * stored key, `""`/`null` clears it, anything else replaces it.
 */
export async function saveAiSettings(input: {
  provider: AiSettings["provider"];
  model: string;
  apiKey?: string | null;
  /** `undefined` keeps the stored address; "" clears it. */
  baseUrl?: string;
}): Promise<void> {
  await put(KEY.provider, input.provider);
  await put(KEY.model, input.model.trim());
  if (input.baseUrl !== undefined) {
    const url = input.baseUrl.trim();
    if (url === "") await remove(KEY.baseUrl);
    else await put(KEY.baseUrl, url);
  }
  if (input.apiKey === undefined) return;
  const key = (input.apiKey ?? "").trim();
  if (key === "") await remove(KEY.apiKey);
  else await put(KEY.apiKey, key);
}

/** The installation's language; English until chosen. */
export async function loadUiLanguage(): Promise<UiLanguage> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY.language } });
  return isUiLanguage(row?.value) ? row.value : "en";
}

export async function saveUiLanguage(lang: UiLanguage): Promise<void> {
  await put(KEY.language, lang);
}

/**
 * Which zodiac charts are shown in (lib/zodiac.ts). Tropical until chosen;
 * the ayanamsa is remembered while the zodiac is tropical, so switching back
 * to sidereal returns to the same school.
 */
export async function loadZodiacSettings(): Promise<ZodiacSettings> {
  const all = await readAll();
  const zodiac = all.get(KEY.zodiac);
  const ayanamsa = all.get(KEY.ayanamsa);
  return {
    zodiac: isZodiac(zodiac) ? zodiac : DEFAULT_ZODIAC.zodiac,
    ayanamsa: isAyanamsa(ayanamsa) ? ayanamsa : DEFAULT_ZODIAC.ayanamsa,
  };
}

export async function saveZodiacSettings(settings: ZodiacSettings): Promise<void> {
  await put(KEY.zodiac, settings.zodiac);
  await put(KEY.ayanamsa, settings.ayanamsa);
}

function parseJson(raw: string | undefined): unknown {
  if (raw === undefined) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** The AI usage ledger (lib/llmUsage.ts): token totals by month, feature
 *  and model. */
export async function loadUsageLedger(): Promise<UsageLedger> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY.usage } });
  return parseLedger(parseJson(row?.value));
}

/** Count one provider reply. Read-modify-write on a single row: two
 *  generations finishing in the same instant could lose one tally, which a
 *  single-user estimate can live with. */
export async function recordUsage(event: UsageEvent): Promise<void> {
  const next = addUsage(await loadUsageLedger(), event, new Date());
  await put(KEY.usage, JSON.stringify(next));
}

export async function clearUsageLedger(): Promise<void> {
  await remove(KEY.usage);
}

/** Price overrides saved from the usage panel (the defaults live in
 *  lib/llmPrices.ts and are not stored). */
export async function loadPriceOverrides(): Promise<Record<string, ModelPrice>> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY.prices } });
  return parsePrices(parseJson(row?.value));
}

export async function savePriceOverrides(prices: Record<string, ModelPrice>): Promise<void> {
  const clean = parsePrices(prices);
  if (Object.keys(clean).length === 0) await remove(KEY.prices);
  else await put(KEY.prices, JSON.stringify(clean));
}
