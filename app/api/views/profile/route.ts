import { NextRequest } from "next/server";
import { positiveIntParam, viewNotFound, viewResponse } from "@/lib/viewCodec";
import { loadProfilePage } from "@/lib/views/profilePage";

/** GET ?id=&version= — the profile page's props (lib/views/profilePage.ts). */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const id = positiveIntParam(q.get("id"));
  const rawVersion = q.get("version");
  const version = rawVersion === null ? undefined : positiveIntParam(rawVersion);
  if (id === null || version === null) return viewNotFound();
  const data = await loadProfilePage(id, version);
  return data ? viewResponse(data) : viewNotFound();
}
