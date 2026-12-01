"use client";

import type { Sign } from "@astralsync/astro-core";
import Markdown from "@/components/Markdown";
import { PLANET_GLYPH_CHARS, SIGN_GLYPH_CHARS } from "@/components/chart/glyphs";
import {
  ASPECT_NAMES,
  CLASSICAL_PLANET_LABELS,
  formatDegreeInSign,
  HEBREW_MONTH_LABELS,
  HEBREW_WEEKDAY_LABELS,
  ordinalHouse,
  PLANET_NAMES,
  SIGN_NAMES,
} from "@/components/format";
import type { CivilDate, HebrewForecastMonth, TransitEvent } from "@/lib/forecast";
import { useT } from "@/components/i18n/useT";
import type { UiLanguage } from "@/lib/appSettingsMeta";
import { formatCivilDate } from "@/lib/i18n/format";
import type { TFunction } from "@/lib/i18n/translate";
import type { ForecastSky } from "@/lib/forecastSky";
import styles from "./forecast.module.css";

/**
 * The computed half of a forecast card: the period summary the AI prompt is
 * built from, laid out for reading. Always shown — it is the whole forecast
 * on an install without a model, and the facts a generated forecast can be
 * checked against on one with.
 */

function day(lang: UiLanguage, d: CivilDate): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return formatCivilDate(lang, `${d.year}-${pad(d.month)}-${pad(d.day)}`, {
    month: "short",
    day: "numeric",
  });
}

function sameDay(a: CivilDate, b: CivilDate): boolean {
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

function span(lang: UiLanguage, from: CivilDate, to: CivilDate): string {
  return sameDay(from, to) ? day(lang, from) : `${day(lang, from)} – ${day(lang, to)}`;
}

function SignLabel({ sign }: { sign: Sign }) {
  const t = useT();
  return (
    <>
      <span className={styles.glyph} aria-hidden="true">
        {SIGN_GLYPH_CHARS[sign] + "\uFE0E"}
      </span>
      {t(SIGN_NAMES[sign])}
    </>
  );
}

/** "Total solar eclipse" — one whole phrase per combination, since the
 *  Hebrew word order differs. */
function eclipseName(t: TFunction, type: string, kind: "solar" | "lunar"): string {
  if (kind === "solar") {
    if (type === "total") return t("Total solar eclipse");
    if (type === "partial") return t("Partial solar eclipse");
    if (type === "annular") return t("Annular solar eclipse");
    return t("Penumbral solar eclipse");
  }
  if (type === "total") return t("Total lunar eclipse");
  if (type === "partial") return t("Partial lunar eclipse");
  if (type === "annular") return t("Annular lunar eclipse");
  return t("Penumbral lunar eclipse");
}

/** The Hebrew month's display name; hebcal's "Adar I"/"Adar II" kept. */
function monthLabel(t: TFunction, m: HebrewForecastMonth): string {
  if (t.lang === "en") return m.monthName;
  if (m.monthName === "Adar I") return t("Adar I");
  if (m.monthName === "Adar II") return t("Adar II");
  return t(HEBREW_MONTH_LABELS[m.monthKey]);
}

function EventLine({ event }: { event: TransitEvent }) {
  const t = useT();
  const planet = (p: keyof typeof PLANET_NAMES) => t(PLANET_NAMES[p]);
  switch (event.type) {
    case "ingress":
      return (
        <>
          <span className={styles.glyph} aria-hidden="true">
            {PLANET_GLYPH_CHARS[event.planet]}
          </span>
          {t("{planet} leaves {sign} for", {
            planet: planet(event.planet),
            sign: t(SIGN_NAMES[event.fromSign]),
          })}{" "}
          <SignLabel sign={event.toSign} />{" "}
          <span className={styles.when}>
            {t("around {date}", { date: day(t.lang, event.aroundDate) })}
          </span>
        </>
      );
    case "station":
      return (
        <>
          <span className={styles.glyph} aria-hidden="true">
            {PLANET_GLYPH_CHARS[event.planet]}
          </span>
          {event.direction === "retrograde"
            ? t("{planet} stations retrograde", { planet: planet(event.planet) })
            : t("{planet} stations direct", { planet: planet(event.planet) })}{" "}
          <span className={styles.when}>
            {t("around {date}", { date: day(t.lang, event.aroundDate) })}
          </span>
        </>
      );
    case "eclipse":
      return (
        <>
          {t("{eclipse} at {degree}", {
            eclipse: eclipseName(t, event.eclipseType, event.kind),
            degree: formatDegreeInSign(event.degreeInSign),
          })}{" "}
          <SignLabel sign={event.sign} />{" "}
          <span className={styles.when}>
            {t("on {date}", { date: day(t.lang, event.date) })}
          </span>
          {event.natalHouse !== null && (
            <>
              {" — "}
              {t("in your {house} house", {
                house: ordinalHouse(event.natalHouse, t.lang),
              })}
            </>
          )}
          {event.natalContacts.length > 0 && (
            <>
              {"; "}
              {event.natalContacts
                .map((c) =>
                  c.aspect === "conjunction"
                    ? t("on your {planet} ({orb}°)", {
                        planet: planet(c.planet),
                        orb: c.orb.toFixed(1),
                      })
                    : t("opposite your {planet} ({orb}°)", {
                        planet: planet(c.planet),
                        orb: c.orb.toFixed(1),
                      }),
                )
                .join(", ")}
            </>
          )}
        </>
      );
  }
}

function WesternSky({ sky }: { sky: Extract<ForecastSky, { mode: "western" }> }) {
  const t = useT();
  const { summary, prose } = sky;
  const isDay = summary.period.kind === "day";
  return (
    <>
      <section className={styles.skySection} aria-label={t("The Moon")}>
        <h4 className={styles.skyHeading}>{t("The Moon")}</h4>
        {isDay ? (
          <p>
            {t("In")} <SignLabel sign={summary.moonBySign[0].sign} />
            {summary.moonNext && (
              <>
                , {t("moving into")} <SignLabel sign={summary.moonNext.sign} />{" "}
                {t("by {date}", { date: day(t.lang, summary.moonNext.date) })}
              </>
            )}
            .
          </p>
        ) : (
          <ul className={styles.chips}>
            {summary.moonBySign.map((m) => (
              <li key={`${m.sign}-${m.fromDate.day}-${m.fromDate.month}`}>
                <SignLabel sign={m.sign} />{" "}
                <span className={styles.when}>{span(t.lang, m.fromDate, m.toDate)}</span>
              </li>
            ))}
          </ul>
        )}
        {summary.natal.moonUncertain && (
          <p className={styles.muted}>
            {t("Your natal Moon sign is uncertain, so contacts to it are approximate.")}
          </p>
        )}
      </section>

      {summary.events.length > 0 && (
        <section className={styles.skySection} aria-label={t("Sky events")}>
          <h4 className={styles.skyHeading}>{t("Sky events")}</h4>
          <ul className={styles.skyList}>
            {summary.events.map((e, i) => (
              <li key={i}>
                <EventLine event={e} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section
        className={styles.skySection}
        aria-label={t("Strongest contacts to your chart")}
      >
        <h4 className={styles.skyHeading}>{t("Strongest contacts to your chart")}</h4>
        {summary.topAspects.length === 0 ? (
          <p className={styles.muted}>
            {t(
              "No transiting planet comes within orb of your natal planets in this period.",
            )}
          </p>
        ) : (
          <ul className={styles.skyList}>
            {summary.topAspects.map((w, i) => {
              const text = prose[i];
              const label = (
                <>
                  <span className={styles.glyph} aria-hidden="true">
                    {PLANET_GLYPH_CHARS[w.a]}
                  </span>
                  {t("{planet} {aspect} natal", {
                    planet: t(PLANET_NAMES[w.a]),
                    aspect: t(ASPECT_NAMES[w.type]).toLowerCase(),
                  })}{" "}
                  <span className={styles.glyph} aria-hidden="true">
                    {PLANET_GLYPH_CHARS[w.b]}
                  </span>
                  {t(PLANET_NAMES[w.b])}{" "}
                  <span className={styles.when}>
                    {w.appliedAllPeriod && !isDay
                      ? summary.period.kind === "week"
                        ? t("in orb all week, closest {date}", {
                            date: day(t.lang, w.closestDate),
                          })
                        : t("in orb all month, closest {date}", {
                            date: day(t.lang, w.closestDate),
                          })
                      : t("closest {date}", { date: day(t.lang, w.closestDate) })}{" "}
                    ({w.minOrb.toFixed(1)}°)
                  </span>
                </>
              );
              return (
                <li key={`${w.a}-${w.b}-${w.type}`}>
                  {text ? (
                    <details className={styles.skyDetails}>
                      <summary>{label}</summary>
                      <div className={styles.body}>
                        <Markdown md={text.bodyMd} />
                      </div>
                    </details>
                  ) : (
                    label
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}

function HebrewSky({ sky }: { sky: Extract<ForecastSky, { mode: "hebrew" }> }) {
  const t = useT();
  const he = t.lang === "he";
  const { summary } = sky;
  const isDay = summary.period.kind === "day";
  return (
    <>
      <section className={styles.skySection} aria-label={t("Hebrew month")}>
        <h4 className={styles.skyHeading}>
          {summary.months.length > 1 ? t("Hebrew months") : t("Hebrew month")}
        </h4>
        <ul className={styles.skyList}>
          {summary.months.map((m) => (
            <li key={`${m.monthName}-${m.fromCivil.month}-${m.fromCivil.day}`}>
              <strong>{monthLabel(t, m)}</strong>
              {!isDay && (
                <span className={styles.when}> {span(t.lang, m.fromCivil, m.toCivil)}</span>
              )}
              {" — "}
              {t("mazal")}{" "}
              <span lang="he" dir="rtl">
                {m.mazal.hebrew}
              </span>{" "}
              (<SignLabel sign={m.mazal.sign as Sign} />) · {t("letter")}{" "}
              <span lang="he" dir="rtl">
                {m.seferYetzirah.letter}
              </span>
              {!he && <> ({capitalize(m.seferYetzirah.letterName)})</>}
              {" · "}
              {t("tribe of {tribe}", {
                tribe: he ? m.seferYetzirah.tribeHebrew : capitalize(m.seferYetzirah.tribe),
              })}
              {" · "}
              {t("faculty of {faculty}", {
                faculty: he ? m.seferYetzirah.facultyHebrew : m.seferYetzirah.faculty,
              })}
            </li>
          ))}
        </ul>
      </section>

      {isDay ? (
        <section className={styles.skySection} aria-label={t("The day")}>
          <h4 className={styles.skyHeading}>{t("The day")}</h4>
          <p>
            <span lang="he" dir="rtl">
              {summary.days[0].hebrew.renderGematriya}
            </span>{" "}
            {t("— {weekday}, ruled by {planet}; the date reduces to {value}.", {
              weekday: t(HEBREW_WEEKDAY_LABELS[summary.days[0].hebrew.weekday]),
              planet: t(CLASSICAL_PLANET_LABELS[summary.days[0].dayPlanet]),
              value: summary.days[0].dateGematria.value,
            })}
          </p>
        </section>
      ) : (
        <details className={styles.skyDetails} open={summary.period.kind === "week"}>
          <summary className={styles.skyHeading}>{t("Day by day")}</summary>
          <div className="tableWrap">
            <table className={styles.dayTable}>
              <thead>
                <tr>
                  <th scope="col">{t("Date")}</th>
                  <th scope="col">{t("Hebrew date")}</th>
                  <th scope="col">{t("Day planet")}</th>
                  <th scope="col">{t("Date number")}</th>
                </tr>
              </thead>
              <tbody>
                {summary.days.map((d) => (
                  <tr key={`${d.civil.month}-${d.civil.day}`}>
                    <td>{day(t.lang, d.civil)}</td>
                    <td lang="he" dir="rtl">
                      {d.hebrew.renderGematriya}
                    </td>
                    <td>{t(CLASSICAL_PLANET_LABELS[d.dayPlanet])}</td>
                    <td>{d.dateGematria.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </>
  );
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default function PeriodSky({ sky }: { sky: ForecastSky }) {
  return (
    <div className={styles.sky}>
      {sky.mode === "western" ? <WesternSky sky={sky} /> : <HebrewSky sky={sky} />}
    </div>
  );
}
