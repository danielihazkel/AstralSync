import { NextRequest } from "next/server";
import { positiveIntParam, viewNotFound, viewResponse } from "@/lib/viewCodec";
import { loadProfileRelocationPage } from "@/lib/views/profileRelocationPage";

/** GET ?id= — the relocation page's props (lib/views/profileRelocationPage.ts). */
export async function GET(req: NextRequest) {
  const id = positiveIntParam(req.nextUrl.searchParams.get("id"));
  if (id === null) return viewNotFound();
  const data = await loadProfileRelocationPage(id);
  return data ? viewResponse(data) : viewNotFound();
}
