"use client";

import Link from "next/link";
import JournalTimeline from "@/components/journal/JournalTimeline";
import { useView } from "@/components/view/useView";
import { useT } from "@/components/i18n/useT";
import ViewShell from "@/components/view/ViewShell";
import type { JournalPageData } from "@/lib/views/journalPage";

/** The cross-profile journal timeline: loaded once from the view route,
 *  filtered client-side (text, mood, tag, profile). Writing stays on each
 *  profile's Journal tab. */
export default function JournalPage() {
  const t = useT();
  const { state, refresh } = useView<JournalPageData>("/api/views/journal");
  return (
    <ViewShell state={state} refresh={refresh} title={() => t("Journal")}>
      {({ entries, nextCursor }) => (
        <main>
          <h1>{t("Journal")}</h1>
          <JournalTimeline entries={entries} nextCursor={nextCursor} />
          <p style={{ marginTop: "1.5rem" }}>
            <Link href="/profiles">{t("← All profiles")}</Link>
          </p>
        </main>
      )}
    </ViewShell>
  );
}
