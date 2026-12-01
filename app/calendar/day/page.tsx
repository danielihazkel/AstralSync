"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import AlmanacPanel from "@/components/calendar/AlmanacPanel";
import { useT } from "@/components/i18n/useT";
import { useView } from "@/components/view/useView";
import ViewShell from "@/components/view/ViewShell";
import { isValidAlmanacDate } from "@/lib/almanacDate";
import type { CalendarDayPageData } from "@/lib/views/calendarDayPage";

/**
 * Day almanac: the full sky story of one civil day (?date=YYYY-MM-DD),
 * deep-linkable from the Sky Calendar's month grid. Like /calendar this is
 * a shell around a client component that computes everything in-browser
 * (offline-capable); only the moon-phase prose comes from the view route.
 * The inner Suspense boundary is for useSearchParams (?intent=) inside the
 * panel.
 */

function AlmanacNotFound() {
  const t = useT();
  return (
    <main>
      <h1>{t("No such day")}</h1>
      <p style={{ color: "var(--text-muted)", margin: "0.75rem 0" }}>
        {t(
          "Almanac dates are YYYY-MM-DD and run 1700-01-01 to 2199-12-31 — the range where the ephemeris holds.",
        )}
      </p>
      <Link href="/calendar">{t("Back to the Sky Calendar")}</Link>
    </main>
  );
}

function AlmanacView() {
  const t = useT();
  const params = useSearchParams();
  const raw = params.get("date");
  const date = raw !== null && isValidAlmanacDate(raw) ? raw : null;
  const { state, refresh } = useView<CalendarDayPageData>(
    date === null ? null : "/api/views/calendar-day",
  );
  return (
    <ViewShell
      state={state}
      refresh={refresh}
      loadingText={t("Loading the day…")}
      notFound={<AlmanacNotFound />}
      title={() => t("Sky almanac — {date}", { date: date ?? "" })}
    >
      {(d) =>
        // A just-invalidated ?date= renders one frame before the view
        // settles on notFound.
        date === null ? (
          <AlmanacNotFound />
        ) : (
          <main>
            <h1>{t("Sky almanac")}</h1>
            <Suspense>
              <AlmanacPanel date={date} moonPhaseProse={d.moonPhaseProse} />
            </Suspense>
          </main>
        )
      }
    </ViewShell>
  );
}

export default function AlmanacPage() {
  return (
    <Suspense>
      <AlmanacView />
    </Suspense>
  );
}
