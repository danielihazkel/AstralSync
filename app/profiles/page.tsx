"use client";

import Link from "next/link";
import EmptyState from "@/components/EmptyState";
import ImportProfileButton from "@/components/profiles/ImportProfileButton";
import ProfileList from "@/components/profiles/ProfileList";
import PairPicker from "@/components/synastry/PairPicker";
import { useView } from "@/components/view/useView";
import ViewShell from "@/components/view/ViewShell";
import type { HomePageData } from "@/lib/views/homePage";
import { useT } from "@/components/i18n/useT";
import styles from "../page.module.css";

/**
 * Every saved chart: the list, the synastry pair picker and import. Reads
 * the same view as the first screen (GET /api/views/home) — one loader,
 * and the service worker's cached copy serves both offline.
 */
export default function ProfilesPage() {
  const t = useT();
  const { state, refresh } = useView<HomePageData>("/api/views/home");
  return (
    <ViewShell state={state} refresh={refresh} title={() => t("Profiles")}>
      {(d) => <ProfilesBody d={d} />}
    </ViewShell>
  );
}

function ProfilesBody({ d }: { d: HomePageData }) {
  // The loader keeps the order of listProfiles(): the primary profile
  // first, so every consumer below inherits "me first" for free.
  const { profiles, primaryId } = d;
  const t = useT();

  return (
    <main>
      <h1>{t("Profiles")}</h1>

      {profiles.length === 0 ? (
        <div className={styles.empty} style={{ marginTop: "1.5rem" }}>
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
        <>
          <p className={styles.tagline}>
            <Link href="/onboarding" className={styles.cta}>
              {t("New profile")}
            </Link>
          </p>
          <ProfileList
            profiles={profiles.map((p) => ({
              ...p,
              createdAt: p.createdAt.toISOString(),
            }))}
          />
        </>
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
          {t("Restore a profile from an export file:")} <ImportProfileButton />
        </p>
      )}
    </main>
  );
}
