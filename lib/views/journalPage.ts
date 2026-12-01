import { listAllJournalEntries } from "@/lib/journal";
import { TIMELINE_PAGE_SIZE } from "@/lib/journalTimeline";

/**
 * The cross-profile journal timeline's first page. Formerly the body of the
 * server page app/journal/page.tsx; the client page now fetches it from
 * GET /api/views/journal.
 */
export async function loadJournalPage() {
  const entries = await listAllJournalEntries({ limit: TIMELINE_PAGE_SIZE });
  const nextCursor =
    entries.length === TIMELINE_PAGE_SIZE
      ? entries[entries.length - 1].id
      : null;
  return { entries, nextCursor };
}

export type JournalPageData = Awaited<ReturnType<typeof loadJournalPage>>;
