"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Fragment, Suspense, type ReactNode } from "react";
import type { AngleAspect, CrossAspect } from "@astralsync/astro-core";
import Markdown from "@/components/Markdown";
import { natalAngleAspectKey, natalAspectKey } from "@/lib/contentKeys";
import type { CyclesEntryProse } from "@/lib/cycles";
import {
  ANGLE_NAMES,
  ASPECT_NAMES,
  PLANET_NAMES,
  POINT_NAMES,
  SIGN_NAMES,
  formatDegreeInSign,
} from "@/components/format";
import PrintButton from "@/components/print/PrintButton";
import YearAheadTransits from "@/components/print/YearAheadTransits";
import { useView } from "@/components/view/useView";
import { useT } from "@/components/i18n/useT";
import type { TFunction } from "@/lib/i18n/translate";
import type { UiLanguage } from "@/lib/appSettingsMeta";
import { formatDate, formatDateTime } from "@/lib/i18n/format";
import ViewShell from "@/components/view/ViewShell";
import { profileHref, profileSubpageHref } from "@/lib/routes";
import { positiveIntParam } from "@/lib/viewCodec";
import type { ProfilePrintCyclesPageData } from "@/lib/views/profilePrintCyclesPage";
import styles from "../print.module.css";

function date(lang: UiLanguage, iso: string): string {
  return formatDate(lang, iso, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function lordName(lord: string, t: TFunction): string {
  const name =
    (PLANET_NAMES as Record<string, string>)[lord] ??
    (POINT_NAMES as Record<string, string>)[lord];
  return name ? t(name) : lord;
}

/** A translated sentence whose {placeholders} hold React nodes (bold
 *  names), so the word order stays the translation's own. */
function fill(text: string, nodes: Record<string, ReactNode>): ReactNode {
  return text
    .split(/\{(\w+)\}/)
    .map((part, i) => (
      <Fragment key={i}>{i % 2 === 1 ? (nodes[part] ?? `{${part}}`) : part}</Fragment>
    ));
}

function ordinal(n: number, lang: UiLanguage): string {
  if (lang === "he") return String(n);
  const suffix =
    n % 10 === 1 && n !== 11
      ? "st"
      : n % 10 === 2 && n !== 12
        ? "nd"
        : n % 10 === 3 && n !== 13
          ? "rd"
          : "th";
  return `${n}${suffix}`;
}

/** A section's library prose, or nothing when unauthored. */
function PrintProse({ entry }: { entry?: CyclesEntryProse }) {
  if (!entry) return null;
  return (
    <div className={styles.readingBody}>
      <Markdown md={entry.bodyMd} />
    </div>
  );
}

/** Contact rows ("Progressed Mars square natal Saturn 0.4°"), each with the
 *  natal pair's archetype when `withProse` — the Cycles tab's folded
 *  readings, printed open. */
function ContactList({
  label,
  rows,
  angleRows = [],
  contacts,
  withProse,
}: {
  label: string;
  rows: CrossAspect[];
  angleRows?: AngleAspect[];
  contacts: Record<string, CyclesEntryProse>;
  withProse: boolean;
}) {
  const t = useT();
  if (rows.length === 0 && angleRows.length === 0) {
    return <p className={styles.muted}>{t("No contact within orb right now.")}</p>;
  }
  const items = [
    ...rows.map((c) => ({
      key: `${c.a}-${c.b}-${c.type}`,
      text: t("{label} {planet} {aspect} natal {natal}", {
        label: t(label),
        planet: t(PLANET_NAMES[c.a]),
        aspect: t(ASPECT_NAMES[c.type]).toLowerCase(),
        natal: t(PLANET_NAMES[c.b]),
      }),
      orb: c.orb,
      prose: c.a === c.b ? undefined : contacts[natalAspectKey(c.a, c.b, c.type)],
    })),
    ...angleRows.map((c) => ({
      key: `${c.planet}-${c.target}-${c.type}`,
      text: t("{label} {planet} {aspect} natal {natal}", {
        label: t(label),
        planet: t(PLANET_NAMES[c.planet]),
        aspect: t(ASPECT_NAMES[c.type]).toLowerCase(),
        natal: t(ANGLE_NAMES[c.target]),
      }),
      orb: c.orb,
      prose: contacts[natalAngleAspectKey(c.planet, c.target, c.type)],
    })),
  ];
  return (
    <ul className={styles.aspectList}>
      {items.map((i) => (
        <li key={i.key} className={withProse && i.prose ? styles.readingSection : undefined}>
          {i.text} <span className={styles.orb}>{i.orb.toFixed(1)}°</span>
          {withProse && <PrintProse entry={i.prose} />}
        </li>
      ))}
    </ul>
  );
}

function CyclesReportView() {
  const t = useT();
  const params = useSearchParams();
  const id = positiveIntParam(params.get("id"));
  const url = id === null ? null : `/api/views/profile-print-cycles?id=${id}`;
  const { state, refresh } = useView<ProfilePrintCyclesPageData>(url);
  return (
    <ViewShell
      state={state}
      refresh={refresh}
      title={(d) => t("{name} — year ahead", { name: d.profile.displayName })}
    >
      {(d) => <CyclesReportBody d={d} />}
    </ViewShell>
  );
}

/**
 * The year-ahead ("cycles") report: profection, firdaria, the progressed
 * chart and its contacts, tertiary progressions, solar arc, zodiacal
 * releasing, and the solar, lunar and slow-planet returns, each with the
 * same library prose as the Cycles tab — plus the client-computed exact
 * transit list for the next twelve months. Composes the same lib calls as
 * the Cycles tab (no data duplication; see
 * lib/views/profilePrintCyclesPage.ts); the browser's "Save as PDF" is the
 * export engine.
 */
function CyclesReportBody({ d }: { d: ProfilePrintCyclesPageData }) {
  const t = useT();
  const lang = t.lang;
  const { profile, cycles, prose, placements } = d;
  const { profection, firdaria, zodiacalReleasing: zr, solarReturn: sr } =
    cycles;
  const lunation = cycles.progressions.lunation;
  const srAsc = sr.chart.houses;
  const srMoon = sr.chart.placements.find((p) => p.planet === "moon");
  const contacts = prose.contacts ?? {};
  const progressedSun = cycles.progressions.placements.find((p) => p.planet === "sun");
  const progressedAsc = cycles.progressions.chart.houses?.ascendant;
  const lr = cycles.lunarReturn;

  return (
    <main className={styles.report}>
      <div className={styles.actions}>
        <Link href={profileHref(profile.id)}>{t("← Back to the profile")}</Link>
        <Link href={profileSubpageHref(profile.id, "print")}>{t("Full chart report")}</Link>
        <PrintButton className={styles.printButton} />
      </div>

      <header>
        <h1>{t("{name} — the year ahead", { name: profile.displayName })}</h1>
        <p className={styles.muted}>
          {t("Cycles report generated {date} · chart version {version}", {
            date: date(lang, cycles.computedAt),
            version: cycles.natal.version,
          })}
          {cycles.natal.isSolarChart &&
            ` · ${t("solar chart — techniques needing houses are omitted")}`}
        </p>
      </header>

      {profection && (
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>
            {t("Annual profection — {ordinal}-house year", {
              ordinal: ordinal(profection.profectedHouse, lang),
            })}
          </h2>
          <p>
            {t(
              "At age {age} the year counts to the {ordinal} house from the Ascendant: {sign}, making {lord} lord of the year until {date}.",
              {
                age: profection.age,
                ordinal: ordinal(profection.profectedHouse, lang),
                sign: t(SIGN_NAMES[profection.profectedSign]),
                lord: t(PLANET_NAMES[profection.yearLord]),
                date: date(lang, profection.yearEndUtc),
              },
            )}
          </p>
          <PrintProse entry={prose.profection} />
        </section>
      )}

      {firdaria && (
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>{t("Firdaria")}</h2>
          <p>
            {fill(t("Major period of {lord} ({from} – {to})"), {
              lord: <strong>{lordName(firdaria.major.lord, t)}</strong>,
              from: date(lang, firdaria.major.startUtc),
              to: date(lang, firdaria.major.endUtc),
            })}
            {firdaria.sub &&
              fill(t(", sub-period of {lord} ({from} – {to})"), {
                lord: <strong>{lordName(firdaria.sub.lord, t)}</strong>,
                from: date(lang, firdaria.sub.startUtc),
                to: date(lang, firdaria.sub.endUtc),
              })}
            .
          </p>
          <PrintProse entry={prose.firdaria} />
          {prose.firdariaSub && firdaria.sub && (
            <>
              <h3 className={styles.readingTitle}>
                {t("The {lord} sub-period", { lord: lordName(firdaria.sub.lord, t) })}
              </h3>
              <PrintProse entry={prose.firdariaSub} />
            </>
          )}
        </section>
      )}

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>
          {t("Secondary progressions — age {age}", {
            age: Math.floor(cycles.progressions.ageYears),
          })}
        </h2>
        <p>
          {progressedSun && (
            <>
              {fill(t("Progressed Sun in {sign}"), {
                sign: <strong>{t(SIGN_NAMES[progressedSun.sign])}</strong>,
              })}
              {progressedAsc !== undefined &&
                fill(t(", progressed Ascendant in {sign}"), {
                  sign: <strong>{t(SIGN_NAMES[chartSign(progressedAsc)])}</strong>,
                })}
              .{" "}
            </>
          )}
          {fill(t("The progressed Sun–Moon cycle stands at the {phase} phase."), {
            phase: <strong>{t(lunation.phaseName)}</strong>,
          })}{" "}
          {t("Next progressed New Moon: {newMoon}; next progressed Full Moon: {fullMoon}.", {
            newMoon: date(lang, lunation.nextNewMoonUtc),
            fullMoon: date(lang, lunation.nextFullMoonUtc),
          })}
        </p>
        <PrintProse entry={prose.progressedSun} />
        <PrintProse entry={prose.progressedMoon} />
        <PrintProse entry={prose.progressedAsc} />
        <h3 className={styles.readingTitle}>{t("Progressed contacts to the natal chart")}</h3>
        <ContactList
          label="Progressed"
          rows={cycles.progressions.crossAspects}
          contacts={contacts}
          withProse
        />
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>
          {t("Tertiary progressions — lunar month {month}", {
            month: Math.floor(cycles.tertiary.ageMonths),
          })}
        </h2>
        <ContactList
          label="Tertiary"
          rows={cycles.tertiary.crossAspects}
          contacts={contacts}
          withProse={false}
        />
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>
          {t("Solar arc directions — arc {arc}°", {
            arc: cycles.solarArc.arcDegrees.toFixed(1),
          })}
        </h2>
        <PrintProse entry={prose.solarArc} />
        <ContactList
          label="Directed"
          rows={cycles.solarArc.crossAspects}
          angleRows={cycles.solarArc.angleAspects}
          contacts={contacts}
          withProse
        />
      </section>

      {zr && (
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>{t("Zodiacal releasing")}</h2>
          <ul className={styles.aspectList}>
            {(
              [
                ["Fortune", zr.fortune],
                ["Spirit", zr.spirit],
              ] as const
            ).map(
              ([label, rel]) =>
                rel.current && (
                  <li key={label}>
                    {t("From {lot} (lot in {lotSign}): {sign} period ({lord}, {from} – {to})", {
                      lot: t(label),
                      lotSign: t(SIGN_NAMES[rel.lotSign]),
                      sign: t(SIGN_NAMES[rel.current.l1.sign]),
                      lord: lordName(rel.current.l1.lord, t),
                      from: date(lang, rel.current.l1.startUtc),
                      to: date(lang, rel.current.l1.endUtc),
                    })}
                    {rel.current.l1.angular === "10th" && ` — ${t("peak years")}`}
                    {rel.current.l1.loosedBond && ` — ${t("after a loosing of the bond")}`}
                    {t("; within it, {sign} until {date}.", {
                      sign: t(SIGN_NAMES[rel.current.l2.sign]),
                      date: date(lang, rel.current.l2.endUtc),
                    })}
                    <PrintProse
                      entry={prose.releasing?.[label === "Fortune" ? "fortune" : "spirit"]}
                    />
                  </li>
                ),
            )}
          </ul>
        </section>
      )}

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>{t("Solar return {year}", { year: sr.year })}</h2>
        <p>
          {t(
            "The Sun returns to its natal degree on {date} (cast for the birth place; the Cycles tab can relocate it).",
            {
              date: formatDateTime(lang, sr.returnUtc, {
                dateStyle: "medium",
                timeStyle: "short",
              }),
            },
          )}
          {srAsc && (
            <>
              {" "}
              {t("Return Ascendant {degree} {sign}", {
                degree: formatDegreeInSign(srAsc.ascendant % 30),
                sign: t(SIGN_NAMES[chartSign(srAsc.ascendant)]),
              })}
              {srMoon &&
                t("; return Moon in {sign} (house {house})", {
                  sign: t(SIGN_NAMES[srMoon.sign]),
                  house: srMoon.house ?? "—",
                })}
              .
            </>
          )}
        </p>
        <PrintProse entry={prose.solarReturn} />
      </section>

      {lr && (
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>{t("Lunar return")}</h2>
          <p>
            {t(
              "The Moon last returned to its natal degree on {date}; this month’s chart holds until {next}",
              { date: date(lang, lr.returnUtc), next: date(lang, lr.nextReturnUtc) },
            )}
            {lr.chart.houses &&
              t(", with the return Ascendant in {sign}", {
                sign: t(SIGN_NAMES[chartSign(lr.chart.houses.ascendant)]),
              })}
            .
          </p>
          <PrintProse entry={prose.lunarReturn} />
        </section>
      )}

      {cycles.planetaryReturns.some((r) => r.nextExactUtc || r.lastExactUtc) && (
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>{t("Jupiter and Saturn returns")}</h2>
          <ul className={styles.aspectList}>
            {cycles.planetaryReturns.map((r) => (
              <li key={r.planet}>
                {t(PLANET_NAMES[r.planet])}:{" "}
                {r.lastExactUtc
                  ? t("last exact {date}", { date: date(lang, r.lastExactUtc) })
                  : t("no return yet")}
                {r.nextExactUtc && t("; next {date}", { date: date(lang, r.nextExactUtc) })}.
              </li>
            ))}
          </ul>
          <PrintProse entry={prose.jupiterReturn} />
          <PrintProse entry={prose.saturnReturn} />
        </section>
      )}

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>
          {t("Exact transits — next twelve months")}
        </h2>
        <YearAheadTransits placements={placements} />
      </section>
    </main>
  );
}

export default function CyclesReportPage() {
  return (
    <Suspense>
      <CyclesReportView />
    </Suspense>
  );
}

/** Sign of an ecliptic longitude, without importing astro-core client-side. */
function chartSign(longitude: number) {
  const SIGNS = [
    "aries",
    "taurus",
    "gemini",
    "cancer",
    "leo",
    "virgo",
    "libra",
    "scorpio",
    "sagittarius",
    "capricorn",
    "aquarius",
    "pisces",
  ] as const;
  return SIGNS[Math.floor((((longitude % 360) + 360) % 360) / 30)];
}
