"use client";

import Link from "next/link";
import type { HouseSystem } from "@astralsync/astro-core";
import type { ResolvedReading } from "@/lib/content";
import type { AstroView, ProfileData, WheelChart } from "@/lib/view-types";
import {
  TIME_CERTAINTY_LABELS,
  formatBirthDate,
  formatOffset,
} from "@/components/format";
import DeleteProfileButton from "@/components/profiles/DeleteProfileButton";
import HouseSystemSelector from "./HouseSystemSelector";
import TagsEditor from "./TagsEditor";
import PrimaryProfileButton from "./PrimaryProfileButton";
import VersionHistory from "./VersionHistory";
import { lunarMansion } from "@/lib/lunarMansions";
import { moonPhaseFromLongitudes } from "@/lib/moonPhase";
import { useT } from "@/components/i18n/useT";
import { downloadJson } from "@/components/downloadJson";
import styles from "./profile.module.css";

/** The single-profile export (every snapshot version), saved as a file —
 *  a download in a browser, the share sheet in the Android app. */
async function exportProfileFile(id: number): Promise<void> {
  const res = await fetch(`/api/profiles/${id}/export`);
  if (!res.ok) return;
  downloadJson(await res.json(), `astralsync-profile-${id}`);
}

export interface SnapshotVersionInfo {
  version: number;
  createdAt: Date | string;
  houseSystem: string;
  isSolarChart: boolean;
  /** What changed versus the previous version; null for v1 / legacy rows. */
  note?: string | null;
}

export default function DetailsPanel({
  profile,
  astro,
  chart,
  versions,
  isLatest,
  reading,
}: {
  profile: ProfileData;
  astro: AstroView;
  chart: WheelChart;
  versions: SnapshotVersionInfo[];
  isLatest: boolean;
  reading: ResolvedReading;
}) {
  const t = useT();
  // Library sections only — the composed synthesis has no entry key.
  const authoredSections = reading.sections.filter((s) => s.key !== null).length;
  const attemptedSections = authoredSections + reading.missingKeys.length;
  const sun = chart.placements.find((p) => p.planet === "sun");
  const moon = chart.placements.find((p) => p.planet === "moon");
  const birthMoon =
    sun && moon
      ? {
          phase: moonPhaseFromLongitudes(sun.longitude, moon.longitude),
          mansion: lunarMansion(moon.longitude),
        }
      : null;
  return (
    <div className={styles.details}>
      <section className={styles.detailsSection}>
        <h3 className={styles.sectionTitle}>{t("Birth data")}</h3>
        <dl className={styles.factList}>
          <dt>{t("Date")}</dt>
          <dd>{formatBirthDate(profile.birthDate, t.lang)}</dd>
          <dt>{t("Time")}</dt>
          <dd>
            {profile.birthTime ?? t("unknown")} (
            {t(TIME_CERTAINTY_LABELS[profile.timeCertainty]).toLowerCase()})
          </dd>
          <dt>{t("Place")}</dt>
          <dd>
            {profile.birthCity
              ? [
                  profile.birthCity.name,
                  profile.birthCity.admin1,
                  profile.birthCity.countryCode,
                ]
                  .filter(Boolean)
                  .join(", ")
              : t("coordinates only")}{" "}
            ({profile.birthLat.toFixed(4)}°, {profile.birthLng.toFixed(4)}°)
          </dd>
          <dt>{t("Time zone")}</dt>
          <dd>
            {profile.tzIana} · {formatOffset(profile.utcOffsetMinutes)}
            {profile.offsetOverridden && ` (${t("manually overridden")})`}
          </dd>
          {profile.fullBirthName && (
            <>
              <dt>{t("Birth name")}</dt>
              <dd>{profile.fullBirthName}</dd>
            </>
          )}
          {profile.hebrewBirthName && (
            <>
              <dt>{t("Hebrew name")}</dt>
              <dd lang="he" dir="rtl">
                {profile.hebrewBirthName}
              </dd>
            </>
          )}
          {birthMoon && (
            <>
              <dt>{t("Moon at birth")}</dt>
              <dd>
                {t("{phase} · mansion {index}, {name} ({meaning})", {
                  phase: t(birthMoon.phase),
                  index: birthMoon.mansion.index,
                  name: birthMoon.mansion.name,
                  meaning: birthMoon.mansion.meaning,
                })}
                {chart.isSolarChart && (
                  <span className={styles.hint}> — {t("approximate: the birth time is unknown")}</span>
                )}
              </dd>
            </>
          )}
          <dt>{t("Computed by")}</dt>
          <dd>
            {astro.engine} v{astro.engineVersion}
          </dd>
        </dl>
        <p className={styles.actionRow}>
          <Link href={`/profile/edit?id=${profile.id}`}>{t("Edit birth data")}</Link>
          <span className={styles.hint}>
            — {t("compute-relevant changes create a new chart version")}
          </span>
        </p>
        <p className={styles.actionRow}>
          <Link href={`/profile/birth-time?id=${profile.id}`}>
            {t("How sure is the birth time?")}
          </Link>
          <span className={styles.hint}>
            {" "}
            — {t("what changes across the window, tested against your life events")}
          </span>
        </p>
        <p className={styles.actionRow}>
          <Link href={`/profile/relocation?id=${profile.id}`}>
            {t("Relocation & astrocartography")}
          </Link>
          <span className={styles.hint}>
            {" "}
            —{" "}
            {t("where on Earth each planet was on an angle, and the chart recast anywhere")}
          </span>
        </p>
      </section>

      <section className={styles.detailsSection}>
        <h3 className={styles.sectionTitle}>{t("Tags")}</h3>
        <TagsEditor profileId={profile.id} tags={profile.tags} />
      </section>

      {isLatest && chart.houses && (
        <section className={styles.detailsSection}>
          <HouseSystemSelector
            profile={profile}
            requestedSystem={astro.houseSystem as HouseSystem}
            actualSystem={chart.houses.system}
            fallbackApplied={chart.houses.fallbackApplied}
          />
        </section>
      )}

      <section className={styles.detailsSection}>
        <VersionHistory
          profileId={profile.id}
          versions={versions}
          currentVersion={astro.version}
        />
      </section>

      <section className={styles.detailsSection}>
        <h3 className={styles.sectionTitle}>{t("Reading coverage")}</h3>
        <p>
          {t(
            "{authored} of {attempted} interpretation sections this chart references are authored.",
            { authored: authoredSections, attempted: attemptedSections },
          )}
        </p>
        {reading.missingKeys.length > 0 ? (
          <details>
            <summary>
              {t.n(
                reading.missingKeys.length,
                "Show the {count} unauthored key",
                "Show the {count} unauthored keys",
              )}
            </summary>
            <ul className={styles.missingKeyList}>
              {reading.missingKeys.map((k) => (
                <li key={k}>
                  <code>{k}</code>
                </li>
              ))}
            </ul>
          </details>
        ) : (
          <p className={styles.hint}>
            {t(
              "Every section this chart references is authored — the Reading tab shows the full set.",
            )}
          </p>
        )}
      </section>

      <section className={styles.detailsSection}>
        <h3 className={styles.sectionTitle}>{t("Your data")}</h3>
        <p className={styles.actionRow}>
          <PrimaryProfileButton
            profileId={profile.id}
            isPrimary={profile.isPrimary}
          />
          <span className={styles.hint}>
            {profile.isPrimary
              ? `— ${t("this is your chart: it leads the Today strip and is preselected in synastry and the day picker")}`
              : `— ${t("mark this as your own chart to lead the Today strip and be preselected elsewhere")}`}
          </span>
        </p>
        <p className={styles.actionRow}>
          {/* A button, not a link to the API: the Android app answers
              /api/* in-page, which only fetch() reaches. */}
          <button
            type="button"
            className={styles.linkButton}
            onClick={() => void exportProfileFile(profile.id)}
          >
            {t("Export everything (JSON)")}
          </button>
          <span className={styles.hint}>
            — {t("every snapshot version, nothing held back")}
          </span>
        </p>
        <p className={styles.actionRow}>
          <a href={`/profile/print?id=${profile.id}`}>{t("Printable report")}</a>
          <span className={styles.hint}>
            —{" "}
            {t(
              "chart, placements, reading and numerology on one page; use your browser’s print dialog to save it as a PDF",
            )}
          </span>
        </p>
        <div className={styles.deleteRow}>
          <DeleteProfileButton
            profileId={profile.id}
            displayName={profile.displayName}
            redirectTo="/"
          />
        </div>
      </section>
    </div>
  );
}
