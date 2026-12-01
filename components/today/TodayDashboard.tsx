"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { HomeLocation, TodayProfile, TodaySky } from "@/lib/today";
// Type-only: the value import stays dynamic so the scan engine loads only
// when the digest is opened.
import type { CalendarAspectEvent } from "@/lib/transitCalendarCore";
import {
  ASPECT_NAMES,
  CLASSICAL_PLANET_LABELS,
  PLANET_NAMES,
  SIGN_NAMES,
  ordinalHouse,
} from "@/components/format";
import { PLANET_GLYPH_CHARS, SIGN_GLYPH_CHARS } from "@/components/chart/glyphs";
import HomeLocationPicker from "@/components/settings/HomeLocationPicker";
import type { Sign } from "@astralsync/astro-core";
import { loadHomeLocation } from "@/lib/homeLocation";
import type { JewishEvent } from "@astralsync/hebrew-core";
import type { AnniversaryEvent } from "@/lib/hebrewAnniversaries";
import type { EntryProse } from "@/lib/content";
import MoonPhaseProse from "@/components/MoonPhaseProse";
import { buildIcs, type IcsEvent } from "@/lib/ics";
import { downloadIcs } from "@/components/downloadIcs";
import { momentHref, todayLocalDate } from "@/components/atDate";
import {
  describeEclipseContacts,
  eclipseContacts,
  natalEclipsePoints,
} from "@/lib/eclipseContacts";
import { universalYear } from "@astralsync/numero-core";
import { useT } from "@/components/i18n/useT";
import type { TFunction } from "@/lib/i18n/translate";
import { natalAspectSummary } from "@/components/transits/transitIcsEvents";
import { formatDate, formatDateTime } from "@/lib/i18n/format";
import { eclipseName } from "@/components/calendar/calendarFormat";
import styles from "./today.module.css";

export interface TodayAnniversaryEvent extends AnniversaryEvent {
  profileId: number;
}

/** Stable default: a fresh [] per render would re-run the recompute effect
 *  (it is a dependency) on every render. */
const NO_ANNIVERSARY_EVENTS: TodayAnniversaryEvent[] = [];

/** The civil date today's Hebrew day belongs to: after sunset, tomorrow's. */
function hebrewDayCivil(h: { civilDate: string; afterSunset: boolean }): string {
  if (!h.afterSunset) return h.civilDate;
  const [y, m, d] = h.civilDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}

interface UpcomingProfile {
  profileId: number;
  displayName: string;
  events: CalendarAspectEvent[];
}

function upcomingIcsEvents(upcoming: UpcomingProfile[], t: TFunction): IcsEvent[] {
  return upcoming.flatMap((u) =>
    u.events.map((e) => ({
      uid: `upcoming-${u.profileId}-${e.a}-${e.b}-${e.type}-${e.utc}`,
      summary: `${natalAspectSummary(t, t(PLANET_NAMES[e.a]), e.type, t(PLANET_NAMES[e.b]))} (${u.displayName})${e.retrograde ? " ℞" : ""}`,
      start: e.utc,
    })),
  );
}

/**
 * The home page's "Today" strip: current Moon, Hebrew date, planetary hour,
 * and notable transits across the saved profiles. Everything is computed
 * in-browser from the bundled engines (dynamic import keeps the ephemeris
 * off other pages), so it works offline and survives midnight. The planetary
 * hour needs a "home location", picked once and kept in localStorage — birth
 * cities are never assumed.
 */
export default function TodayDashboard({
  profiles,
  primaryId = null,
  hiddenCount = 0,
  anniversaryEvents = NO_ANNIVERSARY_EVENTS,
  moonPhaseProse = {},
}: {
  profiles: TodayProfile[];
  /** The primary ("my") chart leads each per-profile list; the rest fold
   *  into a collapsed "other charts" group so the strip stays short. */
  primaryId?: number | null;
  /** Profiles the scan guardrail left out (lib/todayCap). */
  hiddenCount?: number;
  /** Day-dated life events of the scanned charts, for their Hebrew
   *  anniversaries. */
  anniversaryEvents?: TodayAnniversaryEvent[];
  /** The eight moon_phase entries (lib/content resolveMoonPhaseProse). */
  moonPhaseProse?: Record<string, EntryProse>;
}) {
  const t = useT();
  const lang = t.lang;
  const shortDay = (iso: string) =>
    formatDate(lang, iso, { month: "short", day: "numeric" });
  const clock = (iso: string) =>
    formatDateTime(lang, iso, { hour: "2-digit", minute: "2-digit" });
  const [sky, setSky] = useState<TodaySky | null>(null);
  const [jewishToday, setJewishToday] = useState<JewishEvent[]>([]);
  const [anniversaries, setAnniversaries] = useState<
    Array<{ key: number; label: string; profileId: number }>
  >([]);
  const [location, setLocation] = useState<HomeLocation | null>(null);
  const [picking, setPicking] = useState(false);
  const [loaded, setLoaded] = useState(false);
  // The 7-day digest scans ~90 planet pairs per profile, so it computes
  // lazily on first expand and is kept for the session.
  const [upcoming, setUpcoming] = useState<UpcomingProfile[] | null>(null);
  const upcomingStarted = useRef(false);

  const computeUpcoming = useCallback(async () => {
    if (upcomingStarted.current) return;
    upcomingStarted.current = true;
    const { scanAspectEvents } = await import("@/lib/transitCalendarCore");
    const from = new Date();
    const to = new Date(from.getTime() + 7 * 86_400_000);
    setUpcoming(
      profiles.map((p) => ({
        profileId: p.id,
        displayName: p.displayName,
        events: scanAspectEvents(p.placements, from, to),
      })),
    );
  }, [profiles]);

  useEffect(() => {
    setLocation(loadHomeLocation());
    setLoaded(true);
  }, []);

  const recompute = useCallback(
    async (loc: HomeLocation | null) => {
      const [{ computeToday }, { loadOrbSettings }, jewish, hebrewAnniv] =
        await Promise.all([
          import("@/lib/today"),
          import("@/lib/orbSettings"),
          import("@/lib/jewishMonth"),
          import("@/lib/hebrewAnniversaries"),
        ]);
      const now = new Date();
      const orbs = loadOrbSettings();
      const next = computeToday(now, loc, profiles, {
        luminary: orbs.luminary,
        default: orbs.default,
      });
      // Keyed to the strip's own Hebrew day: the home zone's civil date,
      // rolled to tomorrow's observances after sunset.
      setJewishToday(
        jewish.jewishEventsNow(now, next.hebrew, jewish.currentJewishOptions()),
      );
      // A Hebrew anniversary begins at sunset, like the date above it.
      const names = new Map(profiles.map((p) => [p.id, p.displayName]));
      setAnniversaries(
        hebrewAnniv
          .anniversariesOn(anniversaryEvents, hebrewDayCivil(next.hebrew))
          .map((e) => ({
            key: e.id,
            profileId: e.profileId,
            label: `${hebrewAnniv.anniversaryLabel(e.title, e.info.kind, e.info.next!.years)} · ${names.get(e.profileId) ?? ""}`,
          })),
      );
      setSky(next);
    },
    [profiles, anniversaryEvents],
  );

  // Compute on mount and re-check each minute (the planetary hour moves).
  useEffect(() => {
    if (!loaded) return;
    void recompute(location);
    const timer = setInterval(() => void recompute(location), 60_000);
    return () => clearInterval(timer);
  }, [loaded, location, recompute]);

  if (!sky) {
    return (
      <section className={styles.strip} aria-label={t("Today")}>
        <p className={styles.muted}>{t("Reading today’s sky…")}</p>
      </section>
    );
  }

  const moonGlyph = SIGN_GLYPH_CHARS[sky.moon.sign];
  const mazalSign = SIGN_GLYPH_CHARS[sky.hebrew.mazal.sign as Sign] ?? "";
  // Fold only when a primary exists and there is something to fold.
  const splitByPrimary = <T extends { profileId: number }>(items: T[]) => {
    if (primaryId === null) return { lead: items, rest: [] as T[] };
    const lead = items.filter((i) => i.profileId === primaryId);
    if (lead.length === 0) return { lead: items, rest: [] as T[] };
    return { lead, rest: items.filter((i) => i.profileId !== primaryId) };
  };
  const transitGroups = splitByPrimary(sky.transits);
  const upcomingGroups = upcoming ? splitByPrimary(upcoming) : null;

  const transitItems = (items: typeof sky.transits) =>
    items.map((tr) => (
      <li key={tr.profileId}>
        <Link className={styles.who} href={`/profile?id=${tr.profileId}&tab=transits`}>
          {tr.displayName}
        </Link>
        :{" "}
        {tr.aspects.map((a, i) => (
          <span key={`${a.a}-${a.b}-${a.type}`}>
            {i > 0 && ", "}
            {t("{planet} {aspect} natal {target}", {
              planet: t(PLANET_NAMES[a.a]),
              aspect: t(ASPECT_NAMES[a.type]).toLowerCase(),
              target: t(PLANET_NAMES[a.b]),
            })}
            <span className={styles.orb}> ({a.orb.toFixed(1)}°)</span>
          </span>
        ))}
      </li>
    ));

  const upcomingItems = (items: UpcomingProfile[]) =>
    items.map((u) => (
      <div key={u.profileId}>
        <p>
          <Link className={styles.who} href={`/profile?id=${u.profileId}&tab=transits`}>
            {u.displayName}
          </Link>
        </p>
        {u.events.length === 0 ? (
          <p className={styles.muted}>
            {t("No exact transit this week (the Moon is not scanned here).")}
          </p>
        ) : (
          <ul className={styles.transitList}>
            {u.events.map((e) => (
              <li key={`${e.a}-${e.b}-${e.type}-${e.utc}`}>
                <Link
                  href={momentHref(u.profileId, "transits", todayLocalDate(new Date(e.utc)))}
                >
                  {formatDate(lang, e.utc, {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                  })}
                </Link>
                :{" "}
                {t("{planet} {aspect} natal {target}", {
                  planet: t(PLANET_NAMES[e.a]),
                  aspect: t(ASPECT_NAMES[e.type]).toLowerCase(),
                  target: t(PLANET_NAMES[e.b]),
                })}
                {e.retrograde && " ℞"}
                {e.pass.of > 1 &&
                  ` ${t("(pass {n} of {of})", { n: e.pass.n, of: e.pass.of })}`}
              </li>
            ))}
          </ul>
        )}
      </div>
    ));

  return (
    <section className={styles.strip} aria-label={t("Today")}>
      <div className={styles.cards}>
        <div className={styles.card}>
          <h3 className={styles.cardTitle}>{t("Moon")}</h3>
          <p className={styles.big}>
            <span className={styles.glyph} aria-hidden="true">
              {moonGlyph + "︎"}
            </span>
            {t(SIGN_NAMES[sky.moon.sign])}
          </p>
          <p className={styles.muted}>
            {t(sky.moon.phaseName)} ·{" "}
            {t("{pct}% lit", { pct: Math.round(sky.moon.illumination * 100) })}
          </p>
          <MoonPhaseProse phaseName={sky.moon.phaseName} prose={moonPhaseProse} />
          <p className={styles.muted}>
            {t("Mansion {index} · {name}", {
              index: sky.moon.mansion.index,
              name: sky.moon.mansion.name,
            })}
          </p>
          <p className={styles.muted}>
            {t("{quarter} on {date}", {
              quarter: t(sky.moon.nextQuarter.name),
              date: shortDay(sky.moon.nextQuarter.atUtc),
            })}
          </p>
          {sky.moon.voidOfCourse && (
            <p className={styles.muted}>
              {t("Void of course until {time} → enters {sign}", {
                time: clock(sky.moon.voidOfCourse.until),
                sign: t(SIGN_NAMES[sky.moon.voidOfCourse.nextSign]),
              })}
            </p>
          )}
          <Link className={styles.cardLink} href={`/calendar/day?date=${sky.hebrew.civilDate}`}>
            {t("Today’s almanac →")}
          </Link>
        </div>

        <div className={styles.card}>
          <h3 className={styles.cardTitle}>{t("Hebrew date")}</h3>
          <p className={styles.big} lang="he">
            {sky.hebrew.parts.renderGematriya}
          </p>
          <p className={styles.muted}>
            {sky.hebrew.parts.day} {t(sky.hebrew.parts.monthName)}{" "}
            {sky.hebrew.parts.year} ·{" "}
            <span className={styles.glyph} aria-hidden="true">
              {mazalSign + "︎"}
            </span>
            {t("mazal {name}", {
              name: lang === "he" ? sky.hebrew.mazal.hebrew : sky.hebrew.mazal.mazal,
            })}
          </p>
          <p className={styles.muted}>
            {t(
              "Universal year {year} — the numerology of the calendar year, shared by everyone",
              { year: universalYear(Number(sky.hebrew.civilDate.slice(0, 4))).value },
            )}
          </p>
          {jewishToday.length > 0 && (
            <ul className={styles.jewishToday}>
              {jewishToday.map((e) => (
                <li key={`${e.kind}-${e.title}`} className={e.major ? styles.yomTov : undefined}>
                  {lang === "he" ? e.titleHe : e.title}
                </li>
              ))}
            </ul>
          )}
          {anniversaries.length > 0 && (
            <ul className={styles.jewishToday} aria-label={t("Hebrew anniversaries")}>
              {anniversaries.map((a) => (
                <li key={a.key}>
                  <Link href={`/profile?id=${a.profileId}&tab=life-events`}>{a.label}</Link>
                </li>
              ))}
            </ul>
          )}
          {sky.hebrew.approximate && (
            <p className={styles.muted}>
              {t(
                "After sunset the next Hebrew day begins — set a location to account for it.",
              )}
            </p>
          )}
          {primaryId !== null && (
            <Link className={styles.cardLink} href={`/profile?id=${primaryId}&tab=mazal`}>
              {t("Your mazal →")}
            </Link>
          )}
        </div>

        <div className={styles.card}>
          <h3 className={styles.cardTitle}>{t("Planetary hour")}</h3>
          {sky.hour ? (
            <>
              <p className={styles.big}>
                <span className={styles.glyph} aria-hidden="true">
                  {PLANET_GLYPH_CHARS[sky.hour.planet] + "︎"}
                </span>
                {t(CLASSICAL_PLANET_LABELS[sky.hour.planet])}
              </p>
              <p className={styles.muted}>
                {sky.hour.isDay
                  ? t("{nth} hour of the day · day ruler {planet}", {
                      nth: ordinalHouse(sky.hour.hourIndex, lang),
                      planet: t(CLASSICAL_PLANET_LABELS[sky.hour.dayRuler]),
                    })
                  : t("{nth} hour of the night · day ruler {planet}", {
                      nth: ordinalHouse(sky.hour.hourIndex, lang),
                      planet: t(CLASSICAL_PLANET_LABELS[sky.hour.dayRuler]),
                    })}
              </p>
              <p className={styles.muted}>
                {t("until {time}", { time: clock(sky.hour.endUtc) })}
              </p>
            </>
          ) : location ? (
            <p className={styles.muted}>
              {t("No planetary hours here today (no sunrise or sunset).")}
            </p>
          ) : (
            <p className={styles.muted}>
              {t("Set your location to see the current planetary hour.")}
            </p>
          )}
          {picking ? (
            <div className={styles.picker}>
              <HomeLocationPicker
                onPick={(loc) => {
                  setLocation(loc);
                  setPicking(false);
                }}
                onCancel={() => setPicking(false)}
                cancelClassName={styles.linkButton}
              />
            </div>
          ) : (
            <button
              className={styles.linkButton}
              onClick={() => setPicking(true)}
            >
              {location
                ? t("Location: {place} — change", { place: location.label })
                : t("Set location")}
            </button>
          )}
        </div>
      </div>

      {sky.stations.length > 0 && (
        <div className={styles.transits} aria-label={t("Upcoming stations")}>
          <h3 className={styles.cardTitle}>{t("Stations this week")}</h3>
          <ul className={styles.transitList}>
            {sky.stations.map((s) => (
              <li key={`${s.planet}-${s.kind}`}>
                {s.kind === "retrograde"
                  ? t("{planet} stations retrograde around {date}", {
                      planet: t(PLANET_NAMES[s.planet]),
                      date: shortDay(s.aroundUtc),
                    })
                  : t("{planet} stations direct around {date}", {
                      planet: t(PLANET_NAMES[s.planet]),
                      date: shortDay(s.aroundUtc),
                    })}
              </li>
            ))}
          </ul>
        </div>
      )}

      {sky.eclipses.length > 0 && (
        <div className={styles.transits} aria-label={t("Upcoming eclipses")}>
          <h3 className={styles.cardTitle}>{t("Eclipses ahead")}</h3>
          <ul className={styles.transitList}>
            {sky.eclipses.map((e) => {
              // Whose chart it lands on: planets only — the strip carries
              // no houses.
              const hits = profiles
                .map((p) => ({
                  p,
                  contacts: eclipseContacts(e.longitude, natalEclipsePoints(p)),
                }))
                .filter((h) => h.contacts.length > 0);
              return (
                <li key={e.peakUtc}>
                  {eclipseName(t, e)} ·{" "}
                  <span className={styles.glyph} aria-hidden="true">
                    {SIGN_GLYPH_CHARS[e.sign] + "︎"}
                  </span>
                  {t("{position} on {date}", {
                    position: `${Math.floor(e.degreeInSign)}° ${t(SIGN_NAMES[e.sign])}`,
                    date: shortDay(e.peakUtc),
                  })}
                  {hits.map((h) => (
                    <span key={h.p.id} className={styles.eclipseHit}>
                      {" "}
                      —{" "}
                      <Link href={`/profile?id=${h.p.id}&tab=transits`}>{h.p.displayName}</Link>
                      : {describeEclipseContacts(h.contacts, t)}
                    </span>
                  ))}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {sky.transits.length > 0 && (
        <div className={styles.transits} aria-label={t("Notable transits")}>
          <h3 className={styles.cardTitle}>{t("In the sky for your charts")}</h3>
          <ul className={styles.transitList}>{transitItems(transitGroups.lead)}</ul>
          {transitGroups.rest.length > 0 && (
            <details>
              <summary className={styles.muted}>
                {t("Other charts ({count})", { count: transitGroups.rest.length })}
              </summary>
              <ul className={styles.transitList}>
                {transitItems(transitGroups.rest)}
              </ul>
            </details>
          )}
        </div>
      )}

      {profiles.length > 0 && (
        <details
          className={styles.transits}
          onToggle={(e) => {
            if ((e.target as HTMLDetailsElement).open) void computeUpcoming();
          }}
        >
          <summary className={styles.cardTitle}>{t("Upcoming 7 days")}</summary>
          {upcoming === null || upcomingGroups === null ? (
            <p className={styles.muted}>{t("Scanning the week ahead…")}</p>
          ) : (
            <>
              {upcomingItems(upcomingGroups.lead)}
              {upcomingGroups.rest.length > 0 && (
                <details>
                  <summary className={styles.muted}>
                    {t("Other charts ({count})", { count: upcomingGroups.rest.length })}
                  </summary>
                  {upcomingItems(upcomingGroups.rest)}
                </details>
              )}
              {upcoming.some((u) => u.events.length > 0) && (
                <button
                  className={styles.linkButton}
                  onClick={() =>
                    downloadIcs(
                      buildIcs(upcomingIcsEvents(upcoming, t), {
                        calName: "AstralSync — upcoming transits",
                      }),
                      "astralsync-upcoming",
                    )
                  }
                >
                  {t("Export .ics")}
                </button>
              )}
            </>
          )}
        </details>
      )}

      {hiddenCount > 0 && (
        <p className={styles.muted}>
          {t.n(
            hiddenCount,
            "Not scanning {count} less recently viewed chart — open a profile to bring it back into the strip.",
            "Not scanning {count} less recently viewed charts — open a profile to bring it back into the strip.",
          )}
        </p>
      )}
    </section>
  );
}
