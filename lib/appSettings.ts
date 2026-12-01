import { prisma } from "./db";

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

export const LLM_PROVIDERS = ["openai", "anthropic", "off"] as const;
export type LlmProvider = (typeof LLM_PROVIDERS)[number];

export const UI_LANGUAGES = ["en", "he"] as const;
export type UiLanguage = (typeof UI_LANGUAGES)[number];

const KEY = {
  provider: "llm.provider",
  model: "llm.model",
  apiKey: "llm.apiKey",
  language: "ui.language",
} as const;

/** Suggested models per provider; the field is free text. */
export const SUGGESTED_MODELS: Record<Exclude<LlmProvider, "off">, string[]> = {
  anthropic: ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"],
  openai: ["gpt-5", "gpt-5-mini", "gpt-4.1-mini", "gpt-4o-mini"],
};

export const DEFAULT_MODEL: Record<Exclude<LlmProvider, "off">, string> = {
  anthropic: "claude-opus-5-5",
  openai: "gpt-5-mini",
};

export interface AiSettings {
  provider: LlmProvider;
  model: string;
  apiKey: string;
}

/** What GET /api/settings/ai returns — never the key itself. */
export interface PublicAiSettings {
  /** null ⇔ never configured in the app (the .env hook, if any, applies). */
  provider: LlmProvider | null;
  model: string;
  hasKey: boolean;
  /** Last four characters of the stored key, for recognition only. */
  keyHint: string | null;
}

async function readAll(): Promise<Map<string, string>> {
  const rows = await prisma.appSetting.findMany();
  return new Map(rows.map((r) => [r.key, r.value]));
}

function isProvider(v: unknown): v is LlmProvider {
  return (LLM_PROVIDERS as readonly unknown[]).includes(v);
}

export function isUiLanguage(v: unknown): v is UiLanguage {
  return (UI_LANGUAGES as readonly unknown[]).includes(v);
}

/**
 * The AI settings saved in the app, or null when the provider was never
 * chosen there — callers then fall back to the READING_LLM environment.
 */
export async function loadAiSettings(): Promise<AiSettings | null> {
  const all = await readAll();
  const provider = all.get(KEY.provider);
  if (!isProvider(provider)) return null;
  return {
    provider,
    model: all.get(KEY.model) ?? "",
    apiKey: all.get(KEY.apiKey) ?? "",
  };
}

export function toPublicAiSettings(s: AiSettings | null): PublicAiSettings {
  if (!s) return { provider: null, model: "", hasKey: false, keyHint: null };
  return {
    provider: s.provider,
    model: s.model,
    hasKey: s.apiKey !== "",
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
  provider: LlmProvider;
  model: string;
  apiKey?: string | null;
}): Promise<void> {
  await put(KEY.provider, input.provider);
  await put(KEY.model, input.model.trim());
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
