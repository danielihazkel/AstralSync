import type { NextRequest } from "next/server";
import { viewResponse } from "@/lib/viewCodec";
import { loadHomePage } from "@/lib/views/homePage";

/** GET ?date=YYYY-MM-DD — the home page's props (lib/views/homePage.ts).
 *  `date` is the browser's today, for the "your day" block. */
export async function GET(req: NextRequest) {
  return viewResponse(await loadHomePage(req.nextUrl.searchParams.get("date")));
}
