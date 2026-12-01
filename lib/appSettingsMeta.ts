/**
 * Client-safe half of lib/appSettings.ts: the setting unions, model
 * suggestions and the public (key-free) settings shape. No database import,
 * so Settings-page components can use it.
 */

export const LLM_PROVIDERS = ["openai", "anthropic", "custom", "ollama", "off"] as const;
export type LlmProvider = (typeof LLM_PROVIDERS)[number];

/**
 * Providers reached at an address the reader gives: `custom` is any
 * OpenAI-compatible endpoint (a hosted gateway, LM Studio, llama.cpp — the
 * key is optional), `ollama` a local Ollama server (no key at all).
 */
export const BASE_URL_PROVIDERS = ["custom", "ollama"] as const;
export type BaseUrlProvider = (typeof BASE_URL_PROVIDERS)[number];

export function needsBaseUrl(p: LlmProvider): p is BaseUrlProvider {
  return (BASE_URL_PROVIDERS as readonly string[]).includes(p);
}

/** Whether the provider cannot be used without an API key. */
export function requiresApiKey(p: LlmProvider): boolean {
  return p === "openai" || p === "anthropic";
}

export const DEFAULT_BASE_URL: Record<BaseUrlProvider, string> = {
  custom: "",
  ollama: "http://localhost:11434",
};

/** A base URL the app will call: http or https, nothing else. */
export function isHttpUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export const UI_LANGUAGES = ["en", "he"] as const;
export type UiLanguage = (typeof UI_LANGUAGES)[number];

/** Suggested models per provider; the field is free text. */
export const SUGGESTED_MODELS: Record<Exclude<LlmProvider, "off">, string[]> = {
  anthropic: ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"],
  openai: ["gpt-5", "gpt-5-mini", "gpt-4.1-mini", "gpt-4o-mini"],
  // Whatever the endpoint serves — the field is free text.
  custom: [],
  ollama: [],
};

export const DEFAULT_MODEL: Record<Exclude<LlmProvider, "off">, string> = {
  anthropic: "claude-opus-5-5",
  openai: "gpt-5-mini",
  custom: "",
  ollama: "",
};

export interface AiSettings {
  provider: LlmProvider;
  model: string;
  apiKey: string;
  /** The endpoint of a `custom` or `ollama` provider; "" otherwise. */
  baseUrl: string;
}

/** What GET /api/settings/ai returns — never the key itself. */
export interface PublicAiSettings {
  /** null ⇔ never configured in the app (the .env hook, if any, applies). */
  provider: LlmProvider | null;
  model: string;
  hasKey: boolean;
  /** The saved endpoint of a custom or Ollama provider (not a secret). */
  baseUrl: string;
  /** Last four characters of the stored key, for recognition only. */
  keyHint: string | null;
}

export function isUiLanguage(v: unknown): v is UiLanguage {
  return (UI_LANGUAGES as readonly unknown[]).includes(v);
}

export function isLlmProvider(v: unknown): v is LlmProvider {
  return (LLM_PROVIDERS as readonly unknown[]).includes(v);
}
