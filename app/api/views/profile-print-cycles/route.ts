import { NextRequest } from "next/server";
import { positiveIntParam, viewNotFound, viewResponse } from "@/lib/viewCodec";
import { loadProfilePrintCyclesPage } from "@/lib/views/profilePrintCyclesPage";

/** GET ?id= — the year-ahead report's props (lib/views/profilePrintCyclesPage.ts). */
export async function GET(req: NextRequest) {
  const id = positiveIntParam(req.nextUrl.searchParams.get("id"));
  if (id === null) return viewNotFound();
  const data = await loadProfilePrintCyclesPage(id);
  return data ? viewResponse(data) : viewNotFound();
}
