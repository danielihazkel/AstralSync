"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import {
  ANGLE_NAMES,
  ANTISCIA_NAMES,
  ASPECT_NAMES,
  DECLINATION_ASPECT_NAMES,
  PLANET_NAMES,
  SIGN_NAMES,
  TIME_CERTAINTY_LABELS,
  formatBirthDate,
  formatDegreeInSign,
} from "@/components/format";
import { dignityCellText } from "@/components/chart/ChartTables";
import { PLANET_GLYPH_CHARS } from "@/components/chart/glyphs";
import BigThree from "@/components/profile/BigThree";
import ChartWheel from "@/components/chart/ChartWheel";
import ChartPatterns from "@/components/chart/ChartPatterns";
import ChartStats from "@/components/chart/ChartStats";
import Markdown from "@/components/Markdown";
import { textDirection } from "@/lib/languageSettings";
import PrintButton from "@/components/print/PrintButton";
import { useView } from "@/components/view/useView";
import { useT } from "@/components/i18n/useT";
import { formatDate } from "@/lib/i18n/format";
import ViewShell from "@/components/view/ViewShell";
import { profileHref, profileSubpageHref } from "@/lib/routes";
import { positiveIntParam } from "@/lib/viewCodec";
import type { ProfilePrintPageData } from "@/lib/views/profilePrintPage";
import styles from "./print.module.css";

function PrintReportView() {
  const t = useT();
  const params = useSearchParams();
  const id = positiveIntParam(params.get("id"));
  const url = id === null ? null : `/api/views/profile-print?id=${id}`;
  const { state, refresh } = useView<ProfilePrintPageData>(url);
  return (
    <ViewShell
      state={state}
      refresh={refresh}
      title={(d) => t("{name} — report", { name: d.profile.displayName })}
    >
      {(d) => <PrintReportBody d={d} />}
    </ViewShell>
  );
}

/**
 * One long printable report — the tabbed profile page only mounts its active
 * panel, so printing it can never capture the whole chart. This route
 * composes the stored pieces (same lib calls as the profile page, no data
 * duplication; see lib/views/profilePrintPage.ts) and leans on the global
 * print palette; the browser's "Save as PDF" is the export engine.
 */
function PrintReportBody({ d }: { d: ProfilePrintPageData }) {
  const t = useT();
  const {
    profile,
    chart,
    points,
    angleAspects,
    reading,
    llmReading,
    numeroInput,
    dignities,
    showDignities,
    declinationAspects,
    antisciaContacts,
  } = d;
  const showHouses = !chart.isSolarChart;
  const outOfBounds = new Set(d.outOfBounds);

  return (
    <main className={styles.report}>
      <div className={styles.actions}>
        <Link href={profileHref(profile.id)}>{t("← Back to the profile")}</Link>
        <Link href={profileSubpageHref(profile.id, "print/cycles")}>
          {t("Year-ahead report →")}
        </Link>
        <PrintButton className={styles.printButton} />
      </div>

      <header>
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
          ({t(TIME_CERTAINTY_LABELS[profile.timeCertainty]).toLowerCase()})
          {profile.birthCity &&
            ` · ${[profile.birthCity.name, profile.birthCity.admin1, profile.birthCity.countryCode].filter(Boolean).join(", ")}`}
        </p>
      </header>

      <BigThree chart={chart} />

      <section className={styles.section} aria-label={t("Chart wheel")}>
        <ChartWheel
          chart={chart}
          points={points}
          downloadName={`${profile.displayName} chart`}
          // The report has its own placements/aspect tables below — a
          // table-preferring reader would otherwise get them twice.
          viewOverride="wheel"
        />
        <ChartPatterns patterns={d.patterns} />
        <ChartStats stats={d.stats} />
      </section>

      <section className={styles.section} aria-label={t("Placements")}>
        <h2 className={styles.sectionTitle}>{t("Placements")}</h2>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">{t("Planet")}</th>
              <th scope="col">{t("Position")}</th>
              {showHouses && <th scope="col">{t("House")}</th>}
              {showDignities && <th scope="col">{t("Dignity")}</th>}
            </tr>
          </thead>
          <tbody>
            {chart.placements.map((p) => (
              <tr key={p.planet}>
                <td>
                  <span className={styles.glyph} aria-hidden="true">
                    {PLANET_GLYPH_CHARS[p.planet] + "︎"}
                  </span>
                  {t(PLANET_NAMES[p.planet])}
                  {p.retrograde && (
                    <span className={styles.retro} title={t("Retrograde")}>
                      {" "}
                      ℞
                    </span>
                  )}
                  {outOfBounds.has(p.planet) && (
                    <span
                      className={styles.retro}
                      title={t("Out of bounds — beyond the Sun's maximum declination")}
                    >
                      {" "}
                      OOB
                    </span>
                  )}
                </td>
                <td>
                  {formatDegreeInSign(p.degreeInSign)} {t(SIGN_NAMES[p.sign])}
                </td>
                {showHouses && <td>{p.house}</td>}
                {showDignities && (
                  <td>{dignityCellText(dignities[p.planet]) ?? "—"}</td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {(chart.aspects.length > 0 ||
        angleAspects.length > 0 ||
        declinationAspects.length > 0 ||
        antisciaContacts.length > 0) && (
        <section className={styles.section} aria-label={t("Aspects")}>
          <h2 className={styles.sectionTitle}>{t("Aspects")}</h2>
          <ul className={styles.aspectList}>
            {[...chart.aspects]
              .sort((x, y) => x.orb - y.orb)
              .map((a) => (
                <li key={`${a.a}-${a.b}-${a.type}`}>
                  {t("{a} {aspect} {b}", {
                    a: t(PLANET_NAMES[a.a]),
                    aspect: t(ASPECT_NAMES[a.type]).toLowerCase(),
                    b: t(PLANET_NAMES[a.b]),
                  })}
                  <span className={styles.orb}> {t("orb {orb}°", { orb: a.orb.toFixed(1) })}</span>
                </li>
              ))}
            {angleAspects.map((a) => (
              <li key={`${a.planet}-${a.target}-${a.type}`}>
                {t("{a} {aspect} {b}", {
                  a: t(PLANET_NAMES[a.planet]),
                  aspect: t(ASPECT_NAMES[a.type]).toLowerCase(),
                  b: t(ANGLE_NAMES[a.target]),
                })}
                <span className={styles.orb}> {t("orb {orb}°", { orb: a.orb.toFixed(1) })}</span>
              </li>
            ))}
            {declinationAspects.map((a) => (
              <li key={`dec-${a.a}-${a.b}-${a.type}`}>
                {t("{a} {aspect} {b}", {
                  a: t(PLANET_NAMES[a.a]),
                  aspect: t(DECLINATION_ASPECT_NAMES[a.type]).toLowerCase(),
                  b: t(PLANET_NAMES[a.b]),
                })}
                <span className={styles.orb}> {t("orb {orb}°", { orb: a.orb.toFixed(1) })}</span>
              </li>
            ))}
            {antisciaContacts.map((a) => (
              <li key={`ant-${a.a}-${a.b}-${a.type}`}>
                {t("{a} {aspect} {b}", {
                  a: t(PLANET_NAMES[a.a]),
                  aspect: t(ANTISCIA_NAMES[a.type]).toLowerCase(),
                  b: t(PLANET_NAMES[a.b]),
                })}
                <span className={styles.orb}> {t("orb {orb}°", { orb: a.orb.toFixed(1) })}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={styles.section} aria-label={t("Reading")}>
        <h2 className={styles.sectionTitle}>{t("Reading")}</h2>
        {/* The report pins true nodes — the mean-tagged twin exists only
            for the browser-pref display path. */}
        {reading.sections.filter((s) => s.nodeVariant !== "mean").map((s) => (
          <div key={s.key ?? s.title} className={styles.readingSection}>
            <h3 className={styles.readingTitle}>{s.title}</h3>
            <p className={styles.readingSource}>{s.source}</p>
            <div className={styles.readingBody}>
              <Markdown md={s.bodyMd} />
            </div>
          </div>
        ))}
        {llmReading && (
          <div className={styles.readingSection}>
            <h3 className={styles.readingTitle}>{t("AI synthesis")}</h3>
            <p className={styles.readingSource}>
              {t("Generated {date}", {
                date: formatDate(t.lang, llmReading.createdAt, {
                  year: "numeric",
                  month: "numeric",
                  day: "numeric",
                }),
              })}
              {llmReading.modelName &&
                ` · ${llmReading.modelName}`}
            </p>
            <div
              className={styles.readingBody}
              {...textDirection(llmReading.lang)}
            >
              <Markdown md={llmReading.bodyMd} />
            </div>
          </div>
        )}
      </section>

      <section className={styles.section} aria-label={t("Numerology")}>
        <h2 className={styles.sectionTitle}>{t("Numerology")}</h2>
        <p className={styles.numberRow}>
          <span>
            <strong>{numeroInput.lifePath}</strong> {t("Life Path")}
            {numeroInput.isMaster && ` (${t("master")})`}
          </span>
          {numeroInput.destiny && (
            <span>
              <strong>{numeroInput.destiny.value}</strong> {t("Destiny")}
              {numeroInput.destiny.isMaster && ` (${t("master")})`}
            </span>
          )}
          {numeroInput.soulUrge && (
            <span>
              <strong>{numeroInput.soulUrge.value}</strong> {t("Soul Urge")}
              {numeroInput.soulUrge.isMaster && ` (${t("master")})`}
            </span>
          )}
        </p>
      </section>
    </main>
  );
}

export default function PrintReportPage() {
  return (
    <Suspense>
      <PrintReportView />
    </Suspense>
  );
}
