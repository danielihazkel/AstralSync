import { NextRequest } from "next/server";
import { positiveIntParam, viewNotFound, viewResponse } from "@/lib/viewCodec";
import { loadProfilePrintPage } from "@/lib/views/profilePrintPage";

/** GET ?id= — the printable chart report's props (lib/views/profilePrintPage.ts). */
export async function GET(req: NextRequest) {
  const id = positiveIntParam(req.nextUrl.searchParams.get("id"));
  if (id === null) return viewNotFound();
  const data = await loadProfilePrintPage(id);
  return data ? viewResponse(data) : viewNotFound();
}
