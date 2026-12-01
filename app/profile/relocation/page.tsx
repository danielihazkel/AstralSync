"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import RelocationPanel from "@/components/relocation/RelocationPanel";
import { useView } from "@/components/view/useView";
import { useT } from "@/components/i18n/useT";
import ViewShell from "@/components/view/ViewShell";
import { profileHref } from "@/lib/routes";
import { positiveIntParam } from "@/lib/viewCodec";
import type { ProfileRelocationPageData } from "@/lib/views/profileRelocationPage";

/**
 * Relocation and astrocartography: the natal chart's angles drawn across a
 * world map, and the chart recast for any chosen place. The view route
 * hands over the stored chart and the line and angle prose; lines and
 * relocated charts compute in the browser.
 */
function RelocationView() {
  const t = useT();
  const params = useSearchParams();
  const id = positiveIntParam(params.get("id"));
  const { state, refresh } = useView<ProfileRelocationPageData>(
    id === null ? null : `/api/views/profile-relocation?id=${id}`,
  );
  return (
    <ViewShell
      state={state}
      refresh={refresh}
      title={(d) => t("{name} — relocation", { name: d.displayName })}
    >
      {(d) => (
        <main>
          <p style={{ color: "var(--text-muted)" }}>
            <Link href={profileHref(d.id)}>
              {t.lang === "he" ? "→" : "←"} {d.displayName}
            </Link>
          </p>
          <h1>{t("Relocation")}</h1>
          {d.chart.isSolarChart ? (
            <p>
              {t(
                "Relocation moves the angles and houses — and with the birth time unknown, those are exactly what this chart doesn’t have. Add a birth time to draw the map.",
              )}
            </p>
          ) : (
            <Suspense>
              <RelocationPanel profileId={d.id} chart={d.chart} prose={d.prose} />
            </Suspense>
          )}
        </main>
      )}
    </ViewShell>
  );
}

export default function RelocationPage() {
  return (
    <Suspense>
      <RelocationView />
    </Suspense>
  );
}
