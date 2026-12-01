import { NextRequest } from "next/server";
import { positiveIntParam, viewNotFound, viewResponse } from "@/lib/viewCodec";
import { loadProfileEditPage } from "@/lib/views/profileEditPage";

/** GET ?id= — the profile edit page's props (lib/views/profileEditPage.ts). */
export async function GET(req: NextRequest) {
  const id = positiveIntParam(req.nextUrl.searchParams.get("id"));
  if (id === null) return viewNotFound();
  const data = await loadProfileEditPage(id);
  return data ? viewResponse(data) : viewNotFound();
}
