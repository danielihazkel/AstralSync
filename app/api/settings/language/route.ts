import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { loadUiLanguage, saveUiLanguage, UI_LANGUAGES } from "@/lib/appSettings";

/** The installation language: the UI language and the language every AI
 *  generation is written in. */
export async function GET() {
  return NextResponse.json(
    { language: await loadUiLanguage() },
    { headers: { "Cache-Control": "no-store" } },
  );
}

const Body = z.object({ language: z.enum(UI_LANGUAGES) });

export async function PUT(req: NextRequest) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }
  await saveUiLanguage(parsed.data.language);
  return NextResponse.json({ language: parsed.data.language });
}
