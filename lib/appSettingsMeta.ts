/**
 * Client-safe half of lib/appSettings.ts: the setting unions, model
 * suggestions and the public (key-free) settings shape. No database import,
 * so Settings-page components can use it.
 */

export const LLM_PROVIDERS = ["openai", "anthropic", "off"] as const;
export type LlmProvider = (typeof LLM_PROVIDERS)[number];

export const UI_LANGUAGES = ["en", "he"] as const;
export type UiLanguage = (typeof UI_LANGUAGES)[number];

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

export function isUiLanguage(v: unknown): v is UiLanguage {
  return (UI_LANGUAGES as readonly unknown[]).includes(v);
}

export function isLlmProvider(v: unknown): v is LlmProvider {
  return (LLM_PROVIDERS as readonly unknown[]).includes(v);
}
