import { viewResponse } from "@/lib/viewCodec";
import { loadSynastryGroupPage } from "@/lib/views/synastryGroupPage";

/** GET — the group synastry page's props (lib/views/synastryGroupPage.ts).
 *  The page applies its own ?kind= filter client-side. */
export async function GET() {
  return viewResponse(await loadSynastryGroupPage());
}
