import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { loadAiSettings } from "@/lib/appSettings";
import {
  DEFAULT_BASE_URL,
  isHttpUrl,
  needsBaseUrl,
  requiresApiKey,
} from "@/lib/appSettingsMeta";
import {
  DEFAULT_LLM_TUNING,
  llmClientFromSettings,
  LlmUnavailableError,
} from "@/lib/llm";

const Body = z.object({
  provider: z.enum(["openai", "anthropic", "custom", "ollama"]),
  model: z.string().trim().min(1).max(64),
  // Omitted ⇒ test with the stored key (the form never receives it back).
  apiKey: z.string().max(400).optional(),
  baseUrl: z.string().trim().max(200).optional(),
});

/**
 * One tiny round trip to the provider with the settings on the form, so a
 * bad key or model name surfaces before the first real generation. Nothing
 * is saved and no personal data is sent.
 */
export async function POST(req: NextRequest) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }
  const { provider, model } = parsed.data;
  const apiKey = parsed.data.apiKey?.trim() || (await loadAiSettings())?.apiKey || "";
  if (apiKey === "" && requiresApiKey(provider)) {
    return NextResponse.json({ ok: false, message: "No API key entered." });
  }
  let baseUrl: string | undefined;
  if (needsBaseUrl(provider)) {
    baseUrl = parsed.data.baseUrl || DEFAULT_BASE_URL[provider];
    if (!isHttpUrl(baseUrl)) {
      return NextResponse.json({ ok: false, message: "Enter the server address (http:// or https://)." });
    }
  }
  const client = llmClientFromSettings(
    { provider, model, apiKey, baseUrl },
    { ...DEFAULT_LLM_TUNING, timeoutMs: 30_000, maxTokens: 1_000 },
  );
  if (!client) {
    return NextResponse.json({ ok: false, message: "Incomplete settings." });
  }
  try {
    const reply = await client.generate("Reply with the single word: ready");
    return NextResponse.json({ ok: true, reply: reply.trim().slice(0, 80) });
  } catch (e) {
    const message =
      e instanceof LlmUnavailableError ? e.message : "The request failed.";
    return NextResponse.json({ ok: false, message: message.slice(0, 300) });
  }
}
