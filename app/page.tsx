"use client";

import EmptyState from "@/components/EmptyState";
import BackupReminder from "@/components/settings/BackupReminder";
import ImportProfileButton from "@/components/profiles/ImportProfileButton";
import ProfileList from "@/components/profiles/ProfileList";
import PairPicker from "@/components/synastry/PairPicker";
import TodayDashboard from "@/components/today/TodayDashboard";
import { useView } from "@/components/view/useView";
import ViewShell from "@/components/view/ViewShell";
import type { HomePageData } from "@/lib/views/homePage";
import styles from "./page.module.css";

export default function Home() {
  const { state, refresh } = useView<HomePageData>("/api/views/home");
  return (
    <ViewShell state={state} refresh={refresh} title={() => "Profiles"}>
      {(d) => <HomeBody d={d} />}
    </ViewShell>
  );
}

function HomeBody({ d }: { d: HomePageData }) {
  // The loader keeps listProfiles()' order: the primary profile first, so
  // every consumer below inherits "me first" for free.
  const { profiles, primaryId } = d;

  return (
    <main>
      <h1>Profiles</h1>
      <p className={styles.tagline}>
        Natal charts and numerology — computed once, stored forever, fully
        offline.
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
            title="No charts yet"
            hint="Birth data goes in once — the chart, numerology and Mazal snapshots are computed at creation and stored locally forever."
            action={{ href: "/onboarding", label: "Create your first chart" }}
          />
          <p className={styles.tagline}>
            Have an export file? <ImportProfileButton />
          </p>
        </div>
      ) : (
        <ProfileList
          profiles={profiles.map((p) => ({
            ...p,
            createdAt: p.createdAt.toISOString(),
          }))}
        />
      )}

      {profiles.length >= 2 && (
        <PairPicker
          profiles={profiles.map((p) => ({
            id: p.id,
            displayName: p.displayName,
          }))}
          defaultA={primaryId}
        />
      )}

      {profiles.length > 0 && (
        <p className={styles.tagline} style={{ marginTop: "2rem" }}>
          Restore a profile from an export file: <ImportProfileButton />
        </p>
      )}
    </main>
  );
}
