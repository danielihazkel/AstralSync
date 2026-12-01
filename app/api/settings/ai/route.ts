import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  LLM_PROVIDERS,
  loadAiSettings,
  saveAiSettings,
  toPublicAiSettings,
} from "@/lib/appSettings";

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
  await saveAiSettings({ provider, model, apiKey });
  return NextResponse.json(toPublicAiSettings(await loadAiSettings()));
}
