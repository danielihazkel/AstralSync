import { loadAiSettings, recordUsage } from "./appSettings";
import {
  llmClientFromEnv,
  llmClientFromSettings,
  llmTuningFromEnv,
  type LlmClient,
  type LlmTuning,
} from "./llm";
import type { UsageFeature } from "./llmUsage";

/**
 * The active LLM client. Settings chosen in the app win — including an
 * explicit "Off" — and the READING_LLM environment hook applies only when
 * the provider was never chosen in the app. Kept out of lib/llm.ts, which
 * must stay free of the database import.
 *
 * `feature` says what the client is for; every reply's token counts are
 * added to the usage ledger under it (Settings shows the totals). The
 * write is fire-and-forget: a failed tally never fails a generation.
 */
export async function llmClient(feature: UsageFeature = "other"): Promise<LlmClient | null> {
  const hooks: Pick<LlmTuning, "feature" | "onUsage"> = {
    feature,
    onUsage: (event) => {
      void recordUsage(event).catch(() => {});
    },
  };
  const saved = await loadAiSettings();
  if (saved) return llmClientFromSettings(saved, { ...llmTuningFromEnv(), ...hooks });
  return llmClientFromEnv(process.env, hooks);
}

/** Whether AI generation is available — the UI's `llmEnabled` flag. */
export async function llmEnabled(): Promise<boolean> {
  return (await llmClient()) !== null;
}
