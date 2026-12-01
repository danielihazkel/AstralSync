import { NextRequest } from "next/server";
import { positiveIntParam, viewNotFound, viewResponse } from "@/lib/viewCodec";
import { loadProfileBirthTimePage } from "@/lib/views/profileBirthTimePage";

/** GET ?id=&window= — the birth-time page's props (lib/views/profileBirthTimePage.ts). */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const id = positiveIntParam(q.get("id"));
  if (id === null) return viewNotFound();
  const data = await loadProfileBirthTimePage(id, q.get("window") ?? undefined);
  return data ? viewResponse(data) : viewNotFound();
}
