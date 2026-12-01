import { loadAiSettings } from "./appSettings";
import { llmClientFromEnv, llmClientFromSettings, type LlmClient } from "./llm";

/**
 * The active LLM client. Settings chosen in the app win — including an
 * explicit "Off" — and the READING_LLM environment hook applies only when
 * the provider was never chosen in the app. Kept out of lib/llm.ts, which
 * must stay free of the database import.
 */
export async function llmClient(): Promise<LlmClient | null> {
  const saved = await loadAiSettings();
  if (saved) return llmClientFromSettings(saved);
  return llmClientFromEnv();
}

/** Whether AI generation is available — the UI's `llmEnabled` flag. */
export async function llmEnabled(): Promise<boolean> {
  return (await llmClient()) !== null;
}
