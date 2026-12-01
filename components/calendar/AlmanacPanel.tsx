"use client";

import Link from "next/link";
import DayProfileLinks from "@/components/DayProfileLinks";
import { skyHref } from "@/components/atDate";
import { universalYear } from "@astralsync/numero-core";
import MoonPhaseProse from "@/components/MoonPhaseProse";
import type { EntryProse } from "@/lib/content";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { AlmanacDay } from "@/lib/almanac";
import { addDaysCivil, isValidAlmanacDate } from "@/lib/almanacDate";
import type { ElectionalDay, Intent, ScoredWindow } from "@/lib/electional";
import { loadHomeLocation } from "@/lib/homeLocation";
import { buildIcs } from "@/lib/ics";
import type { HomeLocation } from "@/lib/today";
import {
  CLASSICAL_PLANET_LABELS,
  MAJOR_ANGLE_NAMES,
  PLANET_NAMES,
  SIGN_NAMES,
} from "@/components/format";
import { PLANET_GLYPH_CHARS, SIGN_GLYPH_CHARS } from "@/components/chart/glyphs";
import { downloadIcs } from "@/components/downloadIcs";
import HomeLocationPicker from "@/components/settings/HomeLocationPicker";
import {
  almanacDayIcsEvents,
  electionalDayIcsEvents,
  jewishIcsEvents,
} from "./calendarIcsEvents";
import { dayTitle, eclipseText, stampOf, timeOf } from "./calendarFormat";
import { INTENT_OPTIONS, verdictLabel } from "./DayPicker";
import { useT } from "@/components/i18n/useT";
import styles from "./calendar.module.css";
import type { JewishDay } from "@/lib/jewishMonth";
import JewishDayEvents from "./JewishDayEvents";

const VERDICT_CLASS: Record<ScoredWindow["verdict"], string> = {
  good: styles.windowGood,
  mixed: styles.windowMixed,
  avoid: styles.windowAvoid,
};

function todayStr(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/**
 * The day almanac: everything the sky does on one civil day. The moon story
 * and the mundane events come from lib/almanac (shared month cache — free
 * when the month grid already computed it); the electional windows /
 * planetary hours come from lib/electional.scoreDay, recomputed
 * independently when location or intent changes. The chosen intent rides in
 * ?intent= so prev/next day links keep it and a flavored day is linkable.
 */
export default function AlmanacPanel({
  date,
  moonPhaseProse = {},
}: {
  date: string;
  /** The eight moon_phase entries, from the server page. */
  moonPhaseProse?: Record<string, EntryProse>;
}) {
  const t = useT();
  const lang = t.lang;
  const searchParams = useSearchParams();
  const rawIntent = searchParams.get("intent") ?? "";
  const intent: Intent | "" = INTENT_OPTIONS.some((o) => o.value === rawIntent)
    ? (rawIntent as Intent)
    : "";

  const [almanac, setAlmanac] = useState<AlmanacDay | null>(null);
  const [electional, setElectional] = useState<ElectionalDay | null>(null);
  const [location, setLocation] = useState<HomeLocation | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [picking, setPicking] = useState(false);
  const [jewish, setJewish] = useState<JewishDay | null>(null);

  useEffect(() => {
    setLocation(loadHomeLocation());
    setLoaded(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setAlmanac(null);
    void (async () => {
      const { computeAlmanacDay } = await import("@/lib/almanac");
      const day = computeAlmanacDay(date);
      if (!cancelled) setAlmanac(day);
    })();
    return () => {
      cancelled = true;
    };
  }, [date]);

  // The day's Jewish calendar; re-run when the home location changes,
  // since candle-lighting times belong to it.
  useEffect(() => {
    if (!loaded) return;
    let cancelled = false;
    void (async () => {
      const { currentJewishOptions, jewishMonth } = await import(
        "@/lib/jewishMonth"
      );
      const [y, m] = date.split("-").map(Number);
      const day = jewishMonth(y, m, currentJewishOptions())[date] ?? null;
      if (!cancelled) setJewish(day);
    })();
    return () => {
      cancelled = true;
    };
  }, [date, loaded, location]);

  useEffect(() => {
    if (!loaded) return;
    let cancelled = false;
    setElectional(null);
    void (async () => {
      const { scoreDay } = await import("@/lib/electional");
      const [y, m, d] = date.split("-").map(Number);
      const result = scoreDay({
        year: y,
        month: m,
        day: d,
        location,
        intent: intent === "" ? null : intent,
        t,
      });
      if (!cancelled) setElectional(result);
    })();
    return () => {
      cancelled = true;
    };
  }, [date, loaded, location, intent, t]);

  function setIntent(next: Intent | "") {
    // The App Router's shallow-update path (the ProfileTabs pattern):
    // useSearchParams stays in sync with native replaceState.
    const url = new URL(window.location.href);
    if (next === "") url.searchParams.delete("intent");
    else url.searchParams.set("intent", next);
    window.history.replaceState(null, "", url);
  }

  const intentQuery = intent === "" ? "" : `&intent=${intent}`;
  const dayLink = (d: string) => `/calendar/day?date=${d}${intentQuery}`;
  const today = todayStr();
  const intentLabel =
    INTENT_OPTIONS.find((o) => o.value === intent)?.label ?? null;

  return (
    <div className={styles.panel}>
      <div className={styles.controls}>
        <span className={styles.monthLabel}>{dayTitle(date, lang)}</span>
        <span>
          {isValidAlmanacDate(addDaysCivil(date, -1)) && (
            <Link href={dayLink(addDaysCivil(date, -1))} aria-label={t("Previous day")}>
              {t("‹ Prev")}
            </Link>
          )}{" "}
          <Link href="/calendar">{t("Month view")}</Link>{" "}
          {date !== today && <Link href={dayLink(today)}>{t("Today")}</Link>}{" "}
          {isValidAlmanacDate(addDaysCivil(date, 1)) && (
            <Link href={dayLink(addDaysCivil(date, 1))} aria-label={t("Next day")}>
              {t("Next ›")}
            </Link>
          )}{" "}
          {almanac && electional && (
            <button
              onClick={() =>
                downloadIcs(
                  buildIcs(
                    [
                      ...almanacDayIcsEvents(almanac, t),
                      ...electionalDayIcsEvents(
                        electional,
                        intentLabel ? t(intentLabel) : null,
                        t,
                        intent === "" ? null : intent,
                      ),
                      ...jewishIcsEvents(jewish?.events ?? [], t),
                    ],
                    { calName: `AstralSync almanac — ${date}` },
                  ),
                  `astralsync-almanac-${date}`,
                )
              }
            >
              {t("Export .ics")}
            </button>
          )}
        </span>
      </div>
      <DayProfileLinks date={date} />
      <p className={styles.muted}>
        <Link href={skyHref(date)}>{t("Cast the full chart for noon this day →")}</Link>
        {" "}·{" "}
        {t("universal year {year}", {
          year: universalYear(Number(date.slice(0, 4))).value,
        })}
      </p>

      {almanac === null ? (
        <p className={styles.muted}>{t("Computing the day’s sky…")}</p>
      ) : (
        <div className={styles.cards}>
          <section className={styles.card} aria-label={t("Moon")}>
            <h2 className={styles.cardTitle}>{t("Moon")}</h2>
            <p>
              <span aria-hidden="true">
                {SIGN_GLYPH_CHARS[almanac.moon.signAtNoon] + "\uFE0E"}
              </span>{" "}
              {t("Moon in {sign} at noon", {
                sign: t(SIGN_NAMES[almanac.moon.signAtNoon]),
              })}{" "}
              · {t(almanac.phaseName)},{" "}
              {t("{pct}% illuminated", {
                pct: Math.round(almanac.moon.illumination * 100),
              })}{" "}
              ·{" "}
              {t(
                "mansion {index}, {name} ({meaning}) — the tradition gives it to {goodFor}.",
                {
                  index: almanac.mansion.index,
                  name: almanac.mansion.name,
                  meaning: almanac.mansion.meaning,
                  goodFor: almanac.mansion.goodFor,
                },
              )}
            </p>
            <MoonPhaseProse phaseName={almanac.phaseName} prose={moonPhaseProse} />
            <ul className={styles.eventList}>
              {almanac.moon.quarter && (
                <li>
                  <span className={styles.time}>
                    {timeOf(almanac.moon.quarter.utc, lang)}
                  </span>{" "}
                  {t(almanac.moon.quarter.name)}
                </li>
              )}
              {almanac.moon.ingresses.map((i) => (
                <li key={i.utc}>
                  <span className={styles.time}>{timeOf(i.utc, lang)}</span>{" "}
                  {t("Moon enters {sign}", { sign: t(SIGN_NAMES[i.sign]) })}
                </li>
              ))}
              {almanac.moon.voc.map((w) => (
                <li key={w.untilUtc} className={styles.voc}>
                  {t("Void of course {from} → {until} (then {sign})", {
                    from: stampOf(w.fromUtc, lang),
                    until: stampOf(w.untilUtc, lang),
                    sign: t(SIGN_NAMES[w.nextSign]),
                  })}
                </li>
              ))}
              {almanac.moon.eclipses.map((e) => (
                <li key={e.peakUtc} className={styles.eclipse}>
                  <span className={styles.time}>{timeOf(e.peakUtc, lang)}</span>{" "}
                  {eclipseText(t, e)}
                </li>
              ))}
            </ul>
          </section>

          <section className={styles.card} aria-label={t("Aspects perfecting")}>
            <h2 className={styles.cardTitle}>{t("Aspects perfecting")}</h2>
            {almanac.mundane.length === 0 ? (
              <p className={styles.muted}>
                {t(
                  "No planet-to-planet aspect perfects today (Moon aspects are part of the void-of-course story).",
                )}
              </p>
            ) : (
              <ul className={styles.eventList}>
                {almanac.mundane.map((h) => (
                  <li key={`${h.a}-${h.b}-${h.utc}`}>
                    <span className={styles.time}>{timeOf(h.utc, lang)}</span>{" "}
                    <span aria-hidden="true">{PLANET_GLYPH_CHARS[h.a]}</span>{" "}
                    {t(PLANET_NAMES[h.a])}{" "}
                    {MAJOR_ANGLE_NAMES[h.angle]
                      ? t(MAJOR_ANGLE_NAMES[h.angle])
                      : `${h.angle}°`}{" "}
                    <span aria-hidden="true">{PLANET_GLYPH_CHARS[h.b]}</span>{" "}
                    {t(PLANET_NAMES[h.b])}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={styles.card} aria-label={t("Ingresses and stations")}>
            <h2 className={styles.cardTitle}>{t("Ingresses & stations")}</h2>
            {almanac.ingresses.length === 0 &&
            almanac.stations.length === 0 ? (
              <p className={styles.muted}>
                {t("No planet changes sign or direction today.")}
              </p>
            ) : (
              <ul className={styles.eventList}>
                {[
                  ...almanac.stations.map((s) => ({
                    utc: s.utc,
                    text:
                      s.direction === "retrograde"
                        ? t("{planet} stations retrograde", {
                            planet: t(PLANET_NAMES[s.planet]),
                          })
                        : t("{planet} stations direct", {
                            planet: t(PLANET_NAMES[s.planet]),
                          }),
                  })),
                  ...almanac.ingresses.map((i) => ({
                    utc: i.utc,
                    text: t("{planet} enters {sign}", {
                      planet: t(PLANET_NAMES[i.planet]),
                      sign: t(SIGN_NAMES[i.sign]),
                    }),
                  })),
                ]
                  .sort((a, b) => a.utc.localeCompare(b.utc))
                  .map((ev) => (
                    <li key={`${ev.utc}-${ev.text}`}>
                      <span className={styles.time}>{timeOf(ev.utc, lang)}</span>{" "}
                      {ev.text}
                    </li>
                  ))}
              </ul>
            )}
          </section>

          {jewish && (
            <section className={styles.card} aria-label={t("Jewish calendar")}>
              <h2 className={styles.cardTitle}>{t("Jewish calendar")}</h2>
              <JewishDayEvents day={jewish} />
              {!location && (
                <p className={styles.muted}>
                  {t("Set a home location for candle-lighting and havdalah times.")}
                </p>
              )}
            </section>
          )}

          <section
            className={`${styles.card} ${styles.cardWide}`}
            aria-label={t("Timing windows")}
          >
            <h2 className={styles.cardTitle}>{t("Timing windows")}</h2>
            <div className={styles.locationRow}>
              <label>
                {t("Intent")}{" "}
                <select
                  value={intent}
                  onChange={(e) => setIntent(e.target.value as Intent | "")}
                >
                  <option value="">{t("Any")}</option>
                  {INTENT_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {t(o.label)}
                    </option>
                  ))}
                </select>
              </label>
              {location ? (
                <span className={styles.muted}>
                  {t("Hours for {place}", { place: location.label })}{" "}
                  <button onClick={() => setPicking(true)}>{t("Change")}</button>
                </span>
              ) : (
                <span className={styles.muted}>
                  {t("No home location — scoring the whole day.")}{" "}
                  <button onClick={() => setPicking(true)}>{t("Set location")}</button>
                </span>
              )}
            </div>
            {picking && (
              <HomeLocationPicker
                onPick={(loc) => {
                  setLocation(loc);
                  setPicking(false);
                }}
                onCancel={() => setPicking(false)}
              />
            )}
            {electional === null ? (
              <p className={styles.muted}>{t("Scoring the day…")}</p>
            ) : (
              <>
                <p>
                  {t("{planet} rules the day", {
                    planet: t(CLASSICAL_PLANET_LABELS[electional.dayRuler]),
                  })}
                  {electional.mercuryRetrograde && ` · ${t("Mercury retrograde")}`}
                </p>
                <ul className={styles.windowList}>
                  {electional.windows.map((w) => (
                    <li
                      key={w.startUtc}
                      className={`${styles.window} ${VERDICT_CLASS[w.verdict]}`}
                    >
                      <span>
                        <strong>
                          {timeOf(w.startUtc, lang)}–{timeOf(w.endUtc, lang)}
                        </strong>
                        {w.hourRuler && (
                          <>
                            {" "}
                            ·{" "}
                            {w.isDay === false
                              ? t("{planet} hour (night)", {
                                  planet: t(CLASSICAL_PLANET_LABELS[w.hourRuler]),
                                })
                              : t("{planet} hour", {
                                  planet: t(CLASSICAL_PLANET_LABELS[w.hourRuler]),
                                })}
                          </>
                        )}{" "}
                        · {verdictLabel(t, w.verdict)}
                      </span>
                      {w.factors.length > 0 && (
                        <ul className={styles.factorList}>
                          {w.factors.map((f) => (
                            <li key={f.label}>
                              {f.label}
                              {f.score !== 0 &&
                                ` (${f.score > 0 ? "+" : ""}${f.score})`}
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ul>
                <p className={styles.muted}>
                  {t(
                    "Rule-based, not a prediction: void-of-course Moon marks a window “avoid”; the Moon’s applying aspect, the planetary hour and day ruler for your intent, and Mercury retrograde do the rest.",
                  )}
                </p>
              </>
            )}
          </section>
        </div>
      )}

      <p className={styles.muted}>
        {t(
          "Times are shown in your device’s timezone; planetary hours follow the home location’s sun.",
        )}
      </p>
    </div>
  );
}
