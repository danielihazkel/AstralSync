import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  LLM_PROVIDERS,
  loadAiSettings,
  saveAiSettings,
  toPublicAiSettings,
} from "@/lib/appSettings";
import { DEFAULT_BASE_URL, isHttpUrl, needsBaseUrl } from "@/lib/appSettingsMeta";

/**
 * The AI provider settings shown on the Settings page. GET never returns
 * the API key — only whether one is stored and its last four characters.
 */
export async function GET() {
  return NextResponse.json(toPublicAiSettings(await loadAiSettings()), {
    headers: { "Cache-Control": "no-store" },
  });
}

const PutBody = z.object({
  provider: z.enum(LLM_PROVIDERS),
  model: z.string().trim().max(64),
  // Omitted ⇒ keep the stored key; "" or null ⇒ clear it.
  apiKey: z.string().max(400).nullable().optional(),
  // The endpoint of a custom or Ollama provider.
  baseUrl: z.string().trim().max(200).optional(),
});

export async function PUT(req: NextRequest) {
  const parsed = PutBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }
  const { provider, model, apiKey } = parsed.data;
  if (provider !== "off" && model === "") {
    return NextResponse.json({ error: "model_required" }, { status: 400 });
  }
  let baseUrl: string | undefined;
  if (needsBaseUrl(provider)) {
    baseUrl = parsed.data.baseUrl || DEFAULT_BASE_URL[provider];
    if (!isHttpUrl(baseUrl)) {
      return NextResponse.json({ error: "base_url_required" }, { status: 400 });
    }
  }
  await saveAiSettings({ provider, model, apiKey, baseUrl });
  return NextResponse.json(toPublicAiSettings(await loadAiSettings()));
}
