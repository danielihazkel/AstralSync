import { viewResponse } from "@/lib/viewCodec";
import { loadHomePage } from "@/lib/views/homePage";

/** GET — the home page's props (lib/views/homePage.ts). */
export async function GET() {
  return viewResponse(await loadHomePage());
}
