"use client";

import Link from "next/link";
import EmptyState from "@/components/EmptyState";
import BackupReminder from "@/components/settings/BackupReminder";
import ImportProfileButton from "@/components/profiles/ImportProfileButton";
import TodayDashboard from "@/components/today/TodayDashboard";
import { useView } from "@/components/view/useView";
import ViewShell from "@/components/view/ViewShell";
import type { HomePageData } from "@/lib/views/homePage";
import { useT } from "@/components/i18n/useT";
import styles from "./page.module.css";

/**
 * The first screen: today's sky. The profile list used to share this page;
 * it now has its own (app/profiles/page.tsx), so the phone's Today and
 * Profiles tabs each open on what they name.
 */
export default function Home() {
  const t = useT();
  const { state, refresh } = useView<HomePageData>("/api/views/home");
  return (
    <ViewShell state={state} refresh={refresh} title={() => t("Today")}>
      {(d) => <HomeBody d={d} />}
    </ViewShell>
  );
}

function HomeBody({ d }: { d: HomePageData }) {
  const { profiles, primaryId } = d;
  const t = useT();

  return (
    <main>
      <h1>{t("Today")}</h1>
      <p className={styles.tagline}>
        {t(
          "Natal charts and numerology — computed once, stored forever, fully offline.",
        )}
      </p>

      {profiles.length > 0 && <BackupReminder />}

      <TodayDashboard
        profiles={d.todayProfiles}
        primaryId={primaryId}
        hiddenCount={d.hiddenCount}
        anniversaryEvents={d.anniversaryEvents}
        moonPhaseProse={d.moonPhaseProse}
      />

      {profiles.length === 0 ? (
        <div className={styles.empty}>
          <EmptyState
            glyph="✶"
            title={t("No charts yet")}
            hint={t(
              "Birth data goes in once — the chart, numerology and Mazal snapshots are computed at creation and stored locally forever.",
            )}
            action={{ href: "/onboarding", label: t("Create your first chart") }}
          />
          <p className={styles.tagline}>
            {t("Have an export file?")} <ImportProfileButton />
          </p>
        </div>
      ) : (
        <p className={styles.tagline}>
          <Link href="/profiles">{t("All profiles")}</Link>
        </p>
      )}
    </main>
  );
}
