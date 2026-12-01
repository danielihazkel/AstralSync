import { viewResponse } from "@/lib/viewCodec";
import { loadJournalPage } from "@/lib/views/journalPage";

/** GET — the journal page's props (lib/views/journalPage.ts). */
export async function GET() {
  return viewResponse(await loadJournalPage());
}
