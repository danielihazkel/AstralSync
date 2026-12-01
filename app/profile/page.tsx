"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import {
  TIME_CERTAINTY_LABELS,
  TZ_WARNING_COPY,
  formatBirthDate,
  formatOffset,
} from "@/components/format";
import BigThree from "@/components/profile/BigThree";
import ProfileTabs from "@/components/profile/ProfileTabs";
import WelcomeStrip from "@/components/profile/WelcomeStrip";
import { useView } from "@/components/view/useView";
import { useT } from "@/components/i18n/useT";
import ViewShell from "@/components/view/ViewShell";
import { profileHref, profileSubpageHref } from "@/lib/routes";
import { positiveIntParam } from "@/lib/viewCodec";
import type { ProfilePageData } from "@/lib/views/profilePage";
import styles from "./page.module.css";

function ProfileNotFound() {
  const t = useT();
  return (
    <main>
      <h1>{t("Profile not found")}</h1>
      <p style={{ color: "var(--text-muted)", margin: "0.75rem 0" }}>
        {t("This profile (or chart version) doesn't exist — it may have been deleted.")}
      </p>
      <Link href="/profiles">{t("Back to profiles")}</Link>
    </main>
  );
}

function ProfileView() {
  const t = useT();
  const params = useSearchParams();
  const id = positiveIntParam(params.get("id"));
  const rawVersion = params.get("version");
  const version = rawVersion === null ? undefined : positiveIntParam(rawVersion);
  const url =
    id === null || version === null
      ? null
      : `/api/views/profile?id=${id}${version ? `&version=${version}` : ""}`;
  const { state, refresh } = useView<ProfilePageData>(url);
  return (
    <ViewShell
      state={state}
      refresh={refresh}
      loadingText={t("Loading chart…")}
      notFound={<ProfileNotFound />}
      title={(d) => d.profile.displayName}
    >
      {(d) => <ProfileBody d={d} />}
    </ViewShell>
  );
}

function ProfileBody({ d }: { d: ProfilePageData }) {
  const t = useT();
  const {
    profile,
    chart,
    isLatest,
    latestVersion,
    numeroProse,
    arcPeriods,
    points,
    minorAspects,
    angleAspects,
    declinations,
    antisciaContacts,
    aspectMotion,
    versions,
    reading,
    hebrewReading,
    hebrewBirthday,
    hebrewBirthdays,
    llmEnabled,
  } = d;
  return (
    <main>
      <header className={styles.header}>
        <p className={styles.muted}>
          <Link href="/profiles">{t("← All profiles")}</Link>
        </p>
        <h1>{profile.displayName}</h1>
        <p className={styles.birthLine}>
          {profile.birthTime
            ? t("{date} at {time}", {
                date: formatBirthDate(profile.birthDate, t.lang),
                time: profile.birthTime,
              })
            : t("{date} — time unknown", {
                date: formatBirthDate(profile.birthDate, t.lang),
              })}{" "}
          <span className={styles.muted}>
            ({t(TIME_CERTAINTY_LABELS[profile.timeCertainty]).toLowerCase()})
          </span>
        </p>
        <p className={styles.birthLine}>
          {profile.birthCity
            ? [
                profile.birthCity.name,
                profile.birthCity.admin1,
                profile.birthCity.countryCode,
              ]
                .filter(Boolean)
                .join(", ")
            : `${profile.birthLat.toFixed(2)}°, ${profile.birthLng.toFixed(2)}°`}{" "}
          · {profile.tzIana} · {formatOffset(profile.utcOffsetMinutes)}
          {profile.offsetOverridden && (
            <span className={styles.overrideTag}>{t("offset manually set")}</span>
          )}
        </p>
      </header>

      {chart.tzWarnings.includes("pre_1970_offset_uncertain") &&
        !profile.offsetOverridden && (
          <p className={styles.warning}>
            {t(TZ_WARNING_COPY.pre_1970_offset_uncertain)}{" "}
            <Link href={profileSubpageHref(profile.id, "edit")}>{t("Review birth data")}</Link>
          </p>
        )}

      {!isLatest && (
        <p className={styles.versionBanner}>
          {t("Viewing chart version {version} (read-only).", { version: d.astro.version })}{" "}
          <Link href={profileHref(profile.id)}>
            {t("Back to the current version ({version})", { version: latestVersion })}
          </Link>
        </p>
      )}

      <Suspense>
        <WelcomeStrip profileId={profile.id} />
      </Suspense>

      <BigThree chart={d.shown} />

      <ProfileTabs
        profile={profile}
        astro={d.astro}
        numero={d.numero}
        numeroProse={numeroProse}
        chart={chart}
        shown={d.shown}
        zodiac={d.zodiac}
        nakshatras={d.nakshatras}
        arcPeriods={arcPeriods}
        points={points}
        patterns={d.patterns}
        stats={d.stats}
        statsProse={d.statsProse}
        // Read-time overlay with fixed tight orbs (2°) — never stored, and
        // deliberately not orb-configurable so SSR output stays stable.
        minorAspects={minorAspects}
        angleAspects={angleAspects}
        declinations={declinations}
        antisciaContacts={antisciaContacts}
        aspectMotion={aspectMotion}
        versions={versions}
        isLatest={isLatest}
        reading={reading}
        hebrew={d.hebrew}
        hebrewReading={hebrewReading}
        hebrewBirthday={hebrewBirthday}
        hebrewBirthdays={hebrewBirthdays}
        llmEnabled={llmEnabled}
      />
    </main>
  );
}

export default function ProfilePage() {
  return (
    <Suspense>
      <ProfileView />
    </Suspense>
  );
}
