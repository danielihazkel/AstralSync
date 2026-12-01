import { NextRequest } from "next/server";
import { viewNotFound, viewResponse } from "@/lib/viewCodec";
import { loadSynastryPage } from "@/lib/views/synastryPage";

/** GET ?a=&b= — the synastry page's props (lib/views/synastryPage.ts).
 *  Both params absent → the pair picker's data. */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const data = await loadSynastryPage({
    a: q.get("a") ?? undefined,
    b: q.get("b") ?? undefined,
  });
  return data ? viewResponse(data) : viewNotFound();
}
