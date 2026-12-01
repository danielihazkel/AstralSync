import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AYANAMSAS } from "@astralsync/astro-core";
import { loadZodiacSettings, saveZodiacSettings } from "@/lib/appSettings";
import { ZODIACS } from "@/lib/zodiac";

/** How charts are shown: the tropical zodiac, or a sidereal one and its
 *  ayanamsa. A reading preference — nothing stored is recomputed. */
export async function GET() {
  return NextResponse.json(await loadZodiacSettings(), {
    headers: { "Cache-Control": "no-store" },
  });
}

const Body = z.object({
  zodiac: z.enum(ZODIACS),
  ayanamsa: z.enum(AYANAMSAS as unknown as [string, ...string[]]),
});

export async function PUT(req: NextRequest) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }
  const settings = parsed.data as Awaited<ReturnType<typeof loadZodiacSettings>>;
  await saveZodiacSettings(settings);
  return NextResponse.json(settings);
}
