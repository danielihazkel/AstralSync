"use client";

import { canReachApi } from "@/lib/connectivity";
import { useCallback, useEffect, useState } from "react";
import AtInstantPicker from "@/components/AtInstantPicker";
import { localNoonIso } from "@/components/atDate";
import {
  SIGNS,
  type FirdariaLord,
  type ZrPeriod,
} from "@astralsync/astro-core";
import type {
  CyclesData,
  CyclesEntryProse,
  CyclesProse,
} from "@/lib/cycles";
import {
  loadOrbSettings,
  orbQuery,
  saveOrbSettings,
  type OrbSettings,
} from "@/lib/orbSettings";
import { loadHomeLocation } from "@/lib/homeLocation";
import type { HomeLocation } from "@/lib/today";
import type { WheelChart } from "@/lib/view-types";
import HomeLocationPicker from "@/components/settings/HomeLocationPicker";
import OrbSettingsControl from "@/components/settings/OrbSettingsControl";
import { TransitPositionsTable } from "@/components/transits/TransitTables";
import {
  ANGLE_NAMES,
  ASPECT_NAMES,
  formatDegreeInSign,
  ordinalHouse,
  PLANET_NAMES,
  POINT_NAMES,
  SIGN_NAMES,
} from "@/components/format";
import {
  PLANET_GLYPH_CHARS,
  POINT_GLYPH_CHARS,
} from "@/components/chart/glyphs";
import UncertaintyBadge from "@/components/chart/UncertaintyBadge";
import Markdown from "@/components/Markdown";
import { useTabList } from "@/components/useTabList";
import dynamic from "next/dynamic";
import { WheelSkeleton } from "@/components/chart/WheelSkeleton";
import OnThisPage, { type PageSection } from "@/components/OnThisPage";
import { natalAngleAspectKey, natalAspectKey } from "@/lib/contentKeys";
import { buildIcs } from "@/lib/ics";
import { downloadIcs } from "@/components/downloadIcs";
import { cyclesIcsEvents } from "./cyclesIcs";
import { moonPhaseLabel } from "@/components/journal/moonPhaseLabel";
import { useT } from "@/components/i18n/useT";
import type { UiLanguage } from "@/lib/appSettingsMeta";
import { formatDate, formatDateTime } from "@/lib/i18n/format";
import type { TFunction } from "@/lib/i18n/translate";
import styles from "@/components/transits/transits.module.css";

const ChartWheel = dynamic(() => import("@/components/chart/ChartWheel"), {
  loading: () => <WheelSkeleton />,
});
const TransitWheel = dynamic(
  () => import("@/components/transits/TransitWheel"),
  { loading: () => <WheelSkeleton /> },
);

/** The route decorates the view with per-section content-library prose. */
type CyclesPayload = CyclesData & { prose?: CyclesProse };

type State =
  | { kind: "loading" }
  | { kind: "data"; data: CyclesPayload }
  | { kind: "offline" }
  | { kind: "error" };

const PROGRESSION_VIEWS = ["biwheel", "wheel"] as const;
const SR_VIEWS = ["birth", "home"] as const;
const LR_VIEWS = ["birth", "home"] as const;
const ZR_VIEWS = ["fortune", "spirit"] as const;

/** "Mar 2020 – Mar 2030" (yearly) or "3 Mar – 30 Apr 2026" (monthly). */
function zrRange(lang: UiLanguage, p: ZrPeriod, monthly: boolean): string {
  const opts = monthly
    ? ({ year: "numeric", month: "short", day: "numeric" } as const)
    : ({ year: "numeric", month: "short" } as const);
  return `${formatDate(lang, p.startUtc, opts)} – ${formatDate(lang, p.endUtc, opts)}`;
}

/** "Mar 2020" — month and year of an instant. */
function monthYear(lang: UiLanguage, iso: string): string {
  return formatDate(lang, iso, { year: "numeric", month: "short" });
}

/** A releasing period's angularity to the lot (the 10th is the "peak"). */
function angularLabel(t: TFunction, angular: "1st" | "4th" | "7th"): string {
  if (angular === "1st") return t("1st from the lot");
  if (angular === "4th") return t("4th from the lot");
  return t("7th from the lot");
}

function ZrPeriodList({
  periods,
  currentStart,
  monthly,
}: {
  periods: ZrPeriod[];
  currentStart: string;
  monthly: boolean;
}) {
  const t = useT();
  return (
    <ul className={styles.aspectList}>
      {periods.map((p) => (
        <li key={p.startUtc}>
          {t(SIGN_NAMES[p.sign])}{" "}
          <span className={styles.orb}>
            ({t(PLANET_NAMES[p.lord])}) {zrRange(t.lang, p, monthly)}
          </span>
          {p.angular === "10th" && <strong> · {t("peak")}</strong>}
          {p.angular !== null && p.angular !== "10th" && (
            <span className={styles.orb}> · {angularLabel(t, p.angular)}</span>
          )}
          {p.loosedBond && <em> · {t("loosing of the bond")}</em>}
          {p.startUtc === currentStart && <strong> · {t("now")}</strong>}
        </li>
      ))}
    </ul>
  );
}

/** "15°32′ Scorpio" for an ecliptic longitude (progressed ASC/MC line). */
function anglePosition(t: TFunction, longitude: number): string {
  const norm = ((longitude % 360) + 360) % 360;
  return `${formatDegreeInSign(norm % 30)} ${t(SIGN_NAMES[SIGNS[Math.floor(norm / 30)]])}`;
}

/** A contact row's archetype, folded away: the natal pair's reading,
 *  which the progressed or directed contact sets in motion. */
function ContactProse({ entry }: { entry?: CyclesEntryProse }) {
  const t = useT();
  if (!entry) return null;
  return (
    <details className={styles.contactProse}>
      <summary>{t("The pattern this activates")}</summary>
      <Markdown md={entry.bodyMd} />
    </details>
  );
}

/** Library prose under a section's explainer — nothing when unauthored. */
function Prose({ entry }: { entry?: CyclesEntryProse }) {
  if (!entry) return null;
  return (
    <div className={styles.prose}>
      <Markdown md={entry.bodyMd} />
    </div>
  );
}

function lordName(t: TFunction, lord: FirdariaLord): string {
  return lord === "north_node" || lord === "south_node"
    ? t(POINT_NAMES[lord])
    : t(PLANET_NAMES[lord]);
}

function lordGlyph(lord: FirdariaLord): string {
  return lord === "north_node" || lord === "south_node"
    ? POINT_GLYPH_CHARS[lord]
    : PLANET_GLYPH_CHARS[lord] + "︎";
}

/** "Mar 2020 – Mar 2030" for a firdaria period. */
function firdariaRange(lang: UiLanguage, p: { startUtc: string; endUtc: string }): string {
  return `${monthYear(lang, p.startUtc)} – ${monthYear(lang, p.endUtc)}`;
}

/**
 * The Cycles tab: secondary progressions and the current solar return —
 * ephemeral like transits, recomputed against the latest natal snapshot on
 * every fetch and never stored. Same connectivity contract as TransitsPanel:
 * needs a connection, retries when it returns.
 */
export default function CyclesPanel({
  profileId,
  chart,
  isLatest,
  initialAtDate = null,
  onAtDateChange,
}: {
  profileId: number;
  chart: WheelChart;
  isLatest: boolean;
  /** A day pinned by the URL (`?at=`); null = now. */
  initialAtDate?: string | null;
  onAtDateChange?: (date: string | null) => void;
}) {
  const t = useT();
  const [state, setState] = useState<State>({ kind: "loading" });
  // Null = now. Every technique on this tab is a pure function of (natal,
  // instant), so pinning a past day is meaningful: "what was my profection
  // year, releasing period and progressed Sun when that happened?"
  const [atDate, setAtDate] = useState<string | null>(initialAtDate);
  // Separate from `state`: a recompute keeps the previous view on screen.
  // Blanking the panel would unmount the date picker mid-interaction, so a
  // second nudge of the date would be impossible until the first returned.
  const [busy, setBusy] = useState(false);
  // Null until localStorage is read post-mount — the first fetch waits so a
  // custom setting doesn't trigger a default-orbs fetch first.
  const [orbs, setOrbs] = useState<OrbSettings | null>(null);
  const [progView, setProgView] =
    useState<(typeof PROGRESSION_VIEWS)[number]>("biwheel");
  const progTabs = useTabList({
    count: PROGRESSION_VIEWS.length,
    selected: PROGRESSION_VIEWS.indexOf(progView),
    onSelect: (i) => setProgView(PROGRESSION_VIEWS[i]),
    idBase: "progressions-view",
  });
  // Solar return relocation: Birth | Home casting location. The home
  // location is the per-browser setting the almanac uses; Home with no
  // saved location renders the picker inline instead of fetching.
  const [srView, setSrView] = useState<(typeof SR_VIEWS)[number]>("birth");
  const [homeLoc, setHomeLoc] = useState<HomeLocation | null>(null);
  const srTabs = useTabList({
    count: SR_VIEWS.length,
    selected: SR_VIEWS.indexOf(srView),
    onSelect: (i) => setSrView(SR_VIEWS[i]),
    idBase: "solar-return-view",
  });
  // Zodiacal releasing lot: Fortune (events) | Spirit (actions).
  const [zrView, setZrView] = useState<(typeof ZR_VIEWS)[number]>("fortune");
  const zrTabs = useTabList({
    count: ZR_VIEWS.length,
    selected: ZR_VIEWS.indexOf(zrView),
    onSelect: (i) => setZrView(ZR_VIEWS[i]),
    idBase: "zr-view",
  });
  // Lunar return relocation — same Birth | Home pattern as the solar return.
  const [lrView, setLrView] = useState<(typeof LR_VIEWS)[number]>("birth");
  const lrTabs = useTabList({
    count: LR_VIEWS.length,
    selected: LR_VIEWS.indexOf(lrView),
    onSelect: (i) => setLrView(LR_VIEWS[i]),
    idBase: "lunar-return-view",
  });

  useEffect(() => {
    setOrbs(loadOrbSettings());
    setHomeLoc(loadHomeLocation());
  }, []);

  const load = useCallback(async () => {
    if (orbs === null) return;
    if (!canReachApi()) {
      setState({ kind: "offline" });
      return;
    }
    setBusy(true);
    // Only blank the panel when there is nothing to keep; a refetch (new
    // date, new orbs, relocation) leaves the old view up and marks it busy.
    setState((s) => (s.kind === "data" ? s : { kind: "loading" }));
    // Relocate a return when its Home view is active and a home location
    // exists — a whole-payload refetch, same cost model as an orb change
    // (only the relocated chart differs server-side).
    const orbPart = orbQuery(orbs);
    const srPart =
      srView === "home" && homeLoc
        ? `${orbPart ? "&" : "?"}srLat=${homeLoc.lat}&srLng=${homeLoc.lng}`
        : "";
    const lrPart =
      lrView === "home" && homeLoc
        ? `${orbPart || srPart ? "&" : "?"}lrLat=${homeLoc.lat}&lrLng=${homeLoc.lng}`
        : "";
    // Pin the whole cycles view to a chosen day. Everything here is a pure
    // function of (natal, instant), so a past date is as valid as now — the
    // route has always accepted `at`, nothing in the UI ever sent it.
    const atPart = atDate
      ? `${orbPart || srPart || lrPart ? "&" : "?"}at=${encodeURIComponent(localNoonIso(atDate))}`
      : "";
    let res: Response;
    try {
      res = await fetch(
        `/api/cycles/${profileId}${orbPart}${srPart}${lrPart}${atPart}`,
      );
    } catch {
      // sw.js never intercepts /api/*, so a network failure rejects cleanly.
      setBusy(false);
      setState({ kind: "offline" });
      return;
    }
    if (!res.ok) {
      setBusy(false);
      setState({ kind: "error" });
      return;
    }
    setState({ kind: "data", data: await res.json() });
    setBusy(false);
  }, [profileId, orbs, srView, lrView, homeLoc, atDate]);

  useEffect(() => {
    void load();
  }, [load]);

  function changeOrbs(next: OrbSettings) {
    saveOrbSettings(next);
    setOrbs(next); // load re-runs via the dependency
  }

  // Auto-retry once connectivity returns.
  useEffect(() => {
    const onOnline = () => {
      setState((s) => {
        if (s.kind === "offline") void load();
        return s;
      });
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [load]);

  if (state.kind === "loading") {
    return (
      <p className={styles.muted}>{t("Computing progressions and solar return…")}</p>
    );
  }
  if (state.kind === "offline") {
    return (
      <div className={styles.notice} role="status">
        <p>
          {t(
            "Cycles need a live connection — progressions and the solar return are computed fresh for the current moment and never stored. Your saved charts and readings still work offline.",
          )}
        </p>
        <button onClick={() => void load()}>{t("Retry")}</button>
      </div>
    );
  }
  if (state.kind === "error") {
    return (
      <div className={styles.notice} role="status">
        <p>{t("Could not compute cycles right now.")}</p>
        <button onClick={() => void load()}>{t("Retry")}</button>
      </div>
    );
  }

  const { data } = state;
  const showHouses = !data.natal.isSolarChart;
  const moonReason =
    chart.uncertainties.find((u) => u.field === "moon_sign")?.reason ??
    t("The natal Moon sign is uncertain.");
  const {
    progressions,
    solarArc,
    solarReturn,
    lunarReturn,
    planetaryReturns,
    profection,
  } = data;

  return (
    <div className={styles.panel}>
      <AtInstantPicker
        label={t("Cycles as of")}
        date={atDate}
        onChange={(date) => {
          setAtDate(date);
          onAtDateChange?.(date);
        }}
        busy={busy}
      />
      <div className={styles.asOfRow}>
        <span className={styles.muted}>
          {t("As of {date}", { date: formatDateTime(t.lang, data.computedAt) })}
        </span>
        <span>
          <a href={`/profile/print/cycles?id=${profileId}`}>{t("Year-ahead report")}</a>{" "}
          <button
            onClick={() =>
              downloadIcs(
                buildIcs(cyclesIcsEvents(data, profileId, t), {
                  calName: t("Cycles — returns and periods"),
                }),
                "cycles returns and periods",
              )
            }
            title={t("Returns, and where the profection year and firdaria periods end")}
          >
            {t("Dates (.ics)")}
          </button>{" "}
          <button onClick={() => void load()}>{t("Refresh")}</button>
        </span>
      </div>

      <OnThisPage
        sections={[
          profection && { id: "cycles-profection", label: t("Profection") },
          data.firdaria && { id: "cycles-firdaria", label: t("Firdaria") },
          data.zodiacalReleasing && { id: "cycles-releasing", label: t("Releasing") },
          { id: "cycles-progressions", label: t("Progressions") },
          { id: "cycles-tertiary", label: t("Tertiary") },
          { id: "cycles-solar-arc", label: t("Solar arc") },
          lunarReturn && { id: "cycles-lunar-return", label: t("Lunar return") },
          { id: "cycles-solar-return", label: t("Solar return") },
          ...planetaryReturns.map((r) => ({
            id: `cycles-${r.planet}-return`,
            label: t("{planet} return", { planet: t(PLANET_NAMES[r.planet]) }),
          })),
        ].filter((s): s is PageSection => Boolean(s))}
      />

      {!isLatest && (
        <p className={styles.notice}>
          {t(
            "Cycles are computed against the current chart version, not the historical version you are viewing.",
          )}
        </p>
      )}

      {profection && (
        <section id="cycles-profection" aria-label={t("Annual profection")}>
          <h3 className={styles.sectionTitle}>
            {t("Annual profection — {house}-house year", {
              house: ordinalHouse(profection.profectedHouse, t.lang),
            })}
          </h3>
          <p className={styles.muted}>
            {t(
              "At age {age} the year counts to the {house} house from your Ascendant: {sign}, making {lord} lord of the year until your next birthday ({date}). Watch how {lord} fares in the solar return below — traditional practice reads the two together.",
              {
                age: profection.age,
                house: ordinalHouse(profection.profectedHouse, t.lang),
                sign: t(SIGN_NAMES[profection.profectedSign]),
                lord: t(PLANET_NAMES[profection.yearLord]),
                date: formatDate(t.lang, profection.yearEndUtc),
              },
            )}
          </p>
          <Prose entry={data.prose?.profection} />
        </section>
      )}

      {data.firdaria && (
        <section id="cycles-firdaria" aria-label={t("Firdaria")}>
          <h3 className={styles.sectionTitle}>
            {t("Firdaria — {lord} period", {
              lord: lordName(t, data.firdaria.major.lord),
            })}
            {data.firdaria.sub &&
              ` · ${t("{lord} sub-period", { lord: lordName(t, data.firdaria.sub.lord) })}`}
          </h3>
          <p className={styles.muted}>
            {t(
              "The Persian time-lord wheel: a fixed 75-year sequence of planetary periods, its order set once by sect",
            )}{" "}
            (
            {data.firdaria.isDay
              ? t("yours is a day chart")
              : t("yours is a night chart")}
            {data.firdaria.secondCycle && t(", second time around the wheel")}).{" "}
            {t("{lord} rules {range}", {
              lord: lordName(t, data.firdaria.major.lord),
              range: firdariaRange(t.lang, data.firdaria.major),
            })}
            {data.firdaria.sub
              ? t("; within it the {lord} sub-period colors {range}.", {
                  lord: lordName(t, data.firdaria.sub.lord),
                  range: firdariaRange(t.lang, data.firdaria.sub),
                })
              : t(". The node periods run undivided — no sub-lords.")}
          </p>
          <ul className={styles.aspectList}>
            {data.firdaria.cycle.map((p) => (
              <li key={p.lord}>
                <span className={styles.glyph} aria-hidden="true">
                  {lordGlyph(p.lord)}
                </span>
                {lordName(t, p.lord)}{" "}
                <span className={styles.orb}>{firdariaRange(t.lang, p)}</span>
                {p.lord === data.firdaria!.major.lord && <strong> · {t("now")}</strong>}
              </li>
            ))}
          </ul>
          <Prose entry={data.prose?.firdaria} />
          {data.prose?.firdariaSub && data.firdaria.sub && (
            <>
              <h4 className={styles.sectionTitle}>
                {t("The {lord} sub-period", { lord: lordName(t, data.firdaria.sub.lord) })}
              </h4>
              <Prose entry={data.prose.firdariaSub} />
            </>
          )}
        </section>
      )}

      {data.zodiacalReleasing &&
        (() => {
          const zr = data.zodiacalReleasing[zrView];
          return (
            <section id="cycles-releasing" aria-label={t("Zodiacal releasing")}>
              <h3 className={styles.sectionTitle}>
                {t("Zodiacal releasing")} —{" "}
                {zr.current
                  ? t("{sign} period", { sign: t(SIGN_NAMES[zr.current.l1.sign]) })
                  : t("before birth")}
              </h3>
              <div
                className={styles.viewSwitch}
                role="tablist"
                aria-label={t("Releasing lot")}
              >
                <button {...zrTabs.getTabProps(0)}>{t("From Fortune")}</button>
                <button {...zrTabs.getTabProps(1)}>{t("From Spirit")}</button>
              </div>
              <div
                {...zrTabs.getPanelProps(ZR_VIEWS.indexOf(zrView))}
                className={styles.tabPanel}
              >
                <p className={styles.muted}>
                  {zrView === "fortune"
                    ? t(
                        "The Hellenistic time-lord procedure released from the Lot of Fortune (circumstances, the body, what befalls you), in {sign}. Each sign rules a period of its planetary years (360-day years, 30-day months — other software may differ by days); periods in signs angular to the lot are active, the 10th sign the peak.",
                        { sign: t(SIGN_NAMES[zr.lotSign]) },
                      )
                    : t(
                        "The Hellenistic time-lord procedure released from the Lot of Spirit (action, career, what you set in motion), in {sign}. Each sign rules a period of its planetary years (360-day years, 30-day months — other software may differ by days); periods in signs angular to the lot are active, the 10th sign the peak.",
                        { sign: t(SIGN_NAMES[zr.lotSign]) },
                      )}
                </p>
                {zr.current && (
                  <>
                    <p className={styles.muted}>
                      <strong>
                        {t("{sign} general period", {
                          sign: t(SIGN_NAMES[zr.current.l1.sign]),
                        })}
                      </strong>{" "}
                      {t("({lord} as lord), {range} · within it the", {
                        lord: t(PLANET_NAMES[zr.current.l1.lord]),
                        range: zrRange(t.lang, zr.current.l1, false),
                      })}{" "}
                      <strong>{t(SIGN_NAMES[zr.current.l2.sign])}</strong>{" "}
                      {t("sub-period, {range}", {
                        range: zrRange(t.lang, zr.current.l2, true),
                      })}
                      {zr.current.l2.angular === "10th" &&
                        ` — ${t("a peak period")}`}
                      {zr.current.l2.loosedBond &&
                        ` — ${t("begun by a loosing of the bond")}`}
                      .
                    </p>
                    <Prose entry={data.prose?.releasing?.[zrView]} />
                    <details>
                      <summary className={styles.muted}>
                        {t("General periods since birth ({count})", {
                          count: zr.l1.length,
                        })}
                      </summary>
                      <ZrPeriodList
                        periods={zr.l1}
                        currentStart={zr.current.l1.startUtc}
                        monthly={false}
                      />
                    </details>
                    <details>
                      <summary className={styles.muted}>
                        {t("Sub-periods of the current general period ({count})", {
                          count: zr.l2.length,
                        })}
                      </summary>
                      <ZrPeriodList
                        periods={zr.l2}
                        currentStart={zr.current.l2.startUtc}
                        monthly
                      />
                    </details>
                  </>
                )}
              </div>
            </section>
          );
        })()}

      <section id="cycles-progressions" aria-label={t("Secondary progressions")}>
        <h3 className={styles.sectionTitle}>
          {t("Secondary progressions — age {age}", {
            age: progressions.ageYears.toFixed(1),
          })}
        </h3>
        <p className={styles.muted}>
          {t(
            "The day-for-a-year chart: your natal sky advanced one ephemeris day per year of life (progressed date {date}). Slow inner shifts — the progressed Moon changes sign roughly every 2½ years.",
            { date: formatDate(t.lang, progressions.progressedUtc) },
          )}
        </p>

        <div
          className={styles.viewSwitch}
          role="tablist"
          aria-label={t("Progressions view")}
        >
          <button {...progTabs.getTabProps(0)}>{t("Vs. natal")}</button>
          <button {...progTabs.getTabProps(1)}>{t("Progressed wheel")}</button>
        </div>
        {progView === "biwheel" ? (
          <div {...progTabs.getPanelProps(0)} className={styles.tabPanel}>
            <TransitWheel
              chart={chart}
              transits={progressions}
              bodyLabel={t("Progressed")}
              downloadName="progressed bi-wheel"
            />
          </div>
        ) : (
          <div {...progTabs.getPanelProps(1)} className={styles.tabPanel}>
            <p className={styles.muted}>
              {progressions.chart.houses
                ? t(
                    "The progressed chart in its own right: progressed Ascendant {asc}, Midheaven {mc}. The angles advance by the Sun's arc in right ascension, about a degree a year, and the houses are cast from them at the birth place.",
                    {
                      asc: anglePosition(t, progressions.chart.houses.ascendant),
                      mc: anglePosition(t, progressions.chart.houses.mc),
                    },
                  )
                : t(
                    "The progressed chart in its own right. Without a birth time it is a solar chart — no progressed houses or Ascendant.",
                  )}
            </p>
            <ChartWheel
              chart={progressions.chart}
              downloadName="progressed chart"
            />
          </div>
        )}

        <TransitPositionsTable
          placements={progressions.placements}
          showHouses={showHouses}
          positionHeader={t("Progressed position")}
          moonUncertain={data.natal.moonUncertain}
          moonReason={moonReason}
        />

        <h4 className={styles.sectionTitle}>{t("Progressed lunation phase")}</h4>
        <p className={styles.muted}>
          <strong>{moonPhaseLabel(t, progressions.lunation.phaseName)}</strong>{" "}
          {progressions.lunation.waxing
            ? t("({deg}° of the progressed Sun–Moon cycle, waxing).", {
                deg: Math.round(progressions.lunation.phaseDeg),
              })
            : t("({deg}° of the progressed Sun–Moon cycle, waning).", {
                deg: Math.round(progressions.lunation.phaseDeg),
              })}{" "}
          {progressions.lunation.waxing
            ? t(
                "This ~29½-year cycle began at the progressed New Moon of {date}; the next progressed Full Moon falls around {next}, the next New Moon around {after}.",
                {
                  date: monthYear(t.lang, progressions.lunation.lastNewMoonUtc),
                  next: monthYear(t.lang, progressions.lunation.nextFullMoonUtc),
                  after: monthYear(t.lang, progressions.lunation.nextNewMoonUtc),
                },
              )
            : t(
                "This ~29½-year cycle began at the progressed New Moon of {date}; the next progressed New Moon falls around {next}.",
                {
                  date: monthYear(t.lang, progressions.lunation.lastNewMoonUtc),
                  next: monthYear(t.lang, progressions.lunation.nextNewMoonUtc),
                },
              )}{" "}
          {t(
            "New Moon phases seed a chapter, Full Moons bring it to light, the waning half digests it.",
          )}
          {data.natal.moonUncertain &&
            ` ${t("The natal Moon is uncertain (birth time), so these dates are approximate.")}`}
        </p>

        <Prose entry={data.prose?.progressedSun} />
        <Prose entry={data.prose?.progressedMoon} />
        <Prose entry={data.prose?.progressedAsc} />

        <h4 className={styles.sectionTitle}>
          {t("Progressed aspects to the natal chart")}
        </h4>
        {orbs && <OrbSettingsControl value={orbs} onChange={changeOrbs} />}
        {progressions.crossAspects.length === 0 ? (
          <p className={styles.muted}>
            {t(
              "No progressed planet is within orb of a natal placement right now (current orbs: {luminary}° for the luminaries, {other}° otherwise).",
              { luminary: orbs?.luminary ?? 3, other: orbs?.default ?? 2 },
            )}
          </p>
        ) : (
          <ul className={styles.aspectList}>
            {progressions.crossAspects.map((c, i) => (
              <li key={`${c.a}-${c.b}-${c.type}-${i}`}>
                <span className={styles.glyph} aria-hidden="true">
                  {PLANET_GLYPH_CHARS[c.a] + "︎"}
                </span>
                {t("Progressed {planet} {aspect} natal", {
                  planet: t(PLANET_NAMES[c.a]),
                  aspect: t(ASPECT_NAMES[c.type]).toLowerCase(),
                })}{" "}
                <span className={styles.glyph} aria-hidden="true">
                  {PLANET_GLYPH_CHARS[c.b] + "︎"}
                </span>
                {t(PLANET_NAMES[c.b])}
                <span className={styles.orb}> {t("orb {orb}°", { orb: c.orb.toFixed(1) })}</span>
                {c.b === "moon" && data.natal.moonUncertain && (
                  <UncertaintyBadge reason={moonReason} />
                )}
                {c.a !== c.b && (
                  <ContactProse
                    entry={data.prose?.contacts?.[natalAspectKey(c.a, c.b, c.type)]}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="cycles-tertiary" aria-label={t("Tertiary progressions")}>
        <h3 className={styles.sectionTitle}>
          {t("Tertiary progressions — lunar month {month}", {
            month: Math.floor(data.tertiary.ageMonths),
          })}
        </h3>
        <p className={styles.muted}>
          {t(
            "A day for each lunar month of life (progressed date {date}): the tertiary Moon covers about a degree a day, so this layer times the weeks and months where the secondary progressions time the years.",
            { date: formatDate(t.lang, data.tertiary.progressedUtc) },
          )}
        </p>
        <TransitPositionsTable
          placements={data.tertiary.placements}
          showHouses={showHouses}
          positionHeader={t("Tertiary position")}
          moonUncertain={data.natal.moonUncertain}
          moonReason={moonReason}
        />
        {data.tertiary.crossAspects.length === 0 ? (
          <p className={styles.muted}>
            {t(
              "No tertiary planet is within orb of a natal placement right now (current orbs: {luminary}° for the luminaries, {other}° otherwise).",
              { luminary: orbs?.luminary ?? 3, other: orbs?.default ?? 2 },
            )}
          </p>
        ) : (
          <ul className={styles.aspectList}>
            {data.tertiary.crossAspects.map((c, i) => (
              <li key={`${c.a}-${c.b}-${c.type}-${i}`}>
                <span className={styles.glyph} aria-hidden="true">
                  {PLANET_GLYPH_CHARS[c.a] + "︎"}
                </span>
                {t("Tertiary {planet} {aspect} natal", {
                  planet: t(PLANET_NAMES[c.a]),
                  aspect: t(ASPECT_NAMES[c.type]).toLowerCase(),
                })}{" "}
                <span className={styles.glyph} aria-hidden="true">
                  {PLANET_GLYPH_CHARS[c.b] + "︎"}
                </span>
                {t(PLANET_NAMES[c.b])}
                <span className={styles.orb}> {t("orb {orb}°", { orb: c.orb.toFixed(1) })}</span>
                {c.b === "moon" && data.natal.moonUncertain && (
                  <UncertaintyBadge reason={moonReason} />
                )}
                {c.a !== c.b && (
                  <ContactProse
                    entry={data.prose?.contacts?.[natalAspectKey(c.a, c.b, c.type)]}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="cycles-solar-arc" aria-label={t("Solar arc directions")}>
        <h3 className={styles.sectionTitle}>
          {t("Solar arc directions — arc {arc}°", {
            arc: solarArc.arcDegrees.toFixed(1),
          })}
        </h3>
        <p className={styles.muted}>
          {t(
            "Every natal point pushed forward by the progressed Sun’s motion, about a degree per year of life. A symbolic timing overlay rather than a chart of its own — contacts to the natal chart are listed at a fixed 1° orb (the directions convention; orb settings don’t apply here).",
          )}
        </p>
        <Prose entry={data.prose?.solarArc} />

        <TransitPositionsTable
          placements={solarArc.placements}
          showHouses={showHouses}
          positionHeader={t("Directed position")}
          moonUncertain={data.natal.moonUncertain}
          moonReason={moonReason}
        />

        {solarArc.crossAspects.length === 0 &&
        solarArc.angleAspects.length === 0 ? (
          <p className={styles.muted}>
            {showHouses
              ? t(
                  "No directed point is within 1° of a natal placement or angle right now — the next contact arrives as the arc advances.",
                )
              : t(
                  "No directed point is within 1° of a natal placement right now — the next contact arrives as the arc advances.",
                )}
          </p>
        ) : (
          <ul className={styles.aspectList}>
            {solarArc.crossAspects.map((c, i) => (
              <li key={`${c.a}-${c.b}-${c.type}-${i}`}>
                <span className={styles.glyph} aria-hidden="true">
                  {PLANET_GLYPH_CHARS[c.a] + "︎"}
                </span>
                {t("Directed {planet} {aspect} natal", {
                  planet: t(PLANET_NAMES[c.a]),
                  aspect: t(ASPECT_NAMES[c.type]).toLowerCase(),
                })}{" "}
                <span className={styles.glyph} aria-hidden="true">
                  {PLANET_GLYPH_CHARS[c.b] + "︎"}
                </span>
                {t(PLANET_NAMES[c.b])}
                <span className={styles.orb}> {t("orb {orb}°", { orb: c.orb.toFixed(1) })}</span>
                {c.b === "moon" && data.natal.moonUncertain && (
                  <UncertaintyBadge reason={moonReason} />
                )}
                {c.a !== c.b && (
                  <ContactProse
                    entry={data.prose?.contacts?.[natalAspectKey(c.a, c.b, c.type)]}
                  />
                )}
              </li>
            ))}
            {solarArc.angleAspects.map((c, i) => (
              <li key={`${c.planet}-${c.target}-${c.type}-${i}`}>
                <span className={styles.glyph} aria-hidden="true">
                  {PLANET_GLYPH_CHARS[c.planet] + "︎"}
                </span>
                {t("Directed {planet} {aspect} natal {angle}", {
                  planet: t(PLANET_NAMES[c.planet]),
                  aspect: t(ASPECT_NAMES[c.type]).toLowerCase(),
                  angle: t(ANGLE_NAMES[c.target]),
                })}
                <span className={styles.orb}> {t("orb {orb}°", { orb: c.orb.toFixed(1) })}</span>
                <ContactProse
                  entry={data.prose?.contacts?.[natalAngleAspectKey(c.planet, c.target, c.type)]}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      {lunarReturn && (
        <section id="cycles-lunar-return" aria-label={t("Lunar return")}>
          <h3 className={styles.sectionTitle}>{t("Lunar return")}</h3>
          <div
            className={styles.viewSwitch}
            role="tablist"
            aria-label={t("Lunar return location")}
          >
            <button {...lrTabs.getTabProps(0)}>{t("Birth location")}</button>
            <button {...lrTabs.getTabProps(1)}>{t("Home location")}</button>
          </div>
          <div
            {...lrTabs.getPanelProps(LR_VIEWS.indexOf(lrView))}
            className={styles.tabPanel}
          >
            <p className={styles.muted}>
              {t(
                "The chart for the month: cast for the moment the Moon last returned to its natal position ({date}),",
                { date: formatDateTime(t.lang, lunarReturn.returnUtc) },
              )}{" "}
              {lunarReturn.relocated && homeLoc
                ? t(
                    "relocated to {place} — same moment, different horizon: the planets hold their degrees while the houses and Ascendant shift.",
                    { place: homeLoc.label },
                  )
                : t("at the birth location.")}{" "}
              {t("Returns recur every ~27.3 days — this chart colors the lunar month until {date}.", {
                date: formatDate(t.lang, lunarReturn.nextReturnUtc),
              })}
              {(data.natal.isSolarChart || data.natal.moonUncertain) &&
                ` ${t("The natal Moon position is uncertain (birth time), so the return moment is approximate.")}`}
            </p>
            {lrView === "home" && !homeLoc ? (
              <>
                <p className={styles.muted}>
                  {t(
                    "No home location set — pick the city you live in to cast the return there. It is remembered in this browser (the same setting the calendar uses), never stored server-side.",
                  )}
                </p>
                <HomeLocationPicker
                  onPick={(loc) => setHomeLoc(loc)}
                  onCancel={() => setLrView("birth")}
                />
              </>
            ) : (
              <>
                <Prose entry={data.prose?.lunarReturn} />
                <ChartWheel
                  chart={lunarReturn.chart}
                  downloadName={`lunar return${lunarReturn.relocated ? " relocated" : ""}`}
                />
              </>
            )}
          </div>
        </section>
      )}

      <section id="cycles-solar-return" aria-label={t("Solar return")}>
        <h3 className={styles.sectionTitle}>
          {t("Solar return {year}", { year: solarReturn.year })}
        </h3>
        <div
          className={styles.viewSwitch}
          role="tablist"
          aria-label={t("Solar return location")}
        >
          <button {...srTabs.getTabProps(0)}>{t("Birth location")}</button>
          <button {...srTabs.getTabProps(1)}>{t("Home location")}</button>
        </div>
        <div
          {...srTabs.getPanelProps(SR_VIEWS.indexOf(srView))}
          className={styles.tabPanel}
        >
          <p className={styles.muted}>
            {t(
              "The chart for the year: cast for the exact moment the Sun returned to its natal position ({date}),",
              { date: formatDateTime(t.lang, solarReturn.returnUtc) },
            )}{" "}
            {solarReturn.relocated && homeLoc
              ? t(
                  "relocated to {place} — same moment, different horizon: the planets hold their degrees while the houses and Ascendant shift.",
                  { place: homeLoc.label },
                )
              : t("at the birth location.")}
            {data.natal.isSolarChart &&
              ` ${t("The birth time is unknown, so the natal Sun is a noon estimate — the return moment (and this chart's houses) shift with it.")}`}
            {solarReturn.relocated && homeLoc && !data.natal.isSolarChart && (
              <>
                {" "}
                <a
                  href={`/profile/relocation?id=${profileId}&${new URLSearchParams({
                    lat: homeLoc.lat.toFixed(4),
                    lng: homeLoc.lng.toFixed(4),
                    label: homeLoc.label,
                  }).toString()}`}
                >
                  {t("Your birth chart relocated to {place}, with its map", {
                    place: homeLoc.label,
                  })}
                </a>
                .
              </>
            )}
          </p>
          {srView === "home" && !homeLoc ? (
            <>
              <p className={styles.muted}>
                {t(
                  "No home location set — pick the city you live in to cast the return there. It is remembered in this browser (the same setting the calendar uses), never stored server-side.",
                )}
              </p>
              <HomeLocationPicker
                onPick={(loc) => setHomeLoc(loc)}
                onCancel={() => setSrView("birth")}
              />
            </>
          ) : (
            <>
              <Prose entry={data.prose?.solarReturn} />
              <ChartWheel
                chart={solarReturn.chart}
                downloadName={`solar return ${solarReturn.year}${solarReturn.relocated ? " relocated" : ""}`}
              />
            </>
          )}
        </div>
      </section>

      {planetaryReturns.map((r) => (
        <section
          key={r.planet}
          id={`cycles-${r.planet}-return`}
          aria-label={t("{planet} return", { planet: t(PLANET_NAMES[r.planet]) })}
        >
          <h3 className={styles.sectionTitle}>
            <span className={styles.glyph} aria-hidden="true">
              {PLANET_GLYPH_CHARS[r.planet] + "︎"}
            </span>
            {t("{planet} return", { planet: t(PLANET_NAMES[r.planet]) })}
          </h3>
          <p className={styles.muted}>
            {t("{planet} circles the zodiac about every {years} years.", {
              planet: t(PLANET_NAMES[r.planet]),
              years: r.cycleYears.toFixed(1),
            })}{" "}
            {r.lastExactUtc ? (
              <>
                {t("Last exact return {date}", {
                  date: formatDate(t.lang, r.lastExactUtc),
                })}
                {r.nextExactUtc &&
                  ` · ${t("next around {date}", { date: formatDate(t.lang, r.nextExactUtc) })}`}
                .
              </>
            ) : r.nextExactUtc ? (
              t("Your first {planet} return arrives around {date}.", {
                planet: t(PLANET_NAMES[r.planet]),
                date: formatDate(t.lang, r.nextExactUtc),
              })
            ) : null}
            {r.crossings.length > 1 &&
              ` ${t.n(
                r.crossings.length,
                "A retrograde loop makes {count} exact pass over the natal degree in this window — the theme repeats.",
                "A retrograde loop makes {count} exact passes over the natal degree in this window — the theme repeats.",
              )}`}
          </p>
          <Prose
            entry={
              r.planet === "jupiter"
                ? data.prose?.jupiterReturn
                : data.prose?.saturnReturn
            }
          />
          {r.chart && (
            <>
              <p className={styles.muted}>
                {r.planet === "jupiter"
                  ? t(
                      "The chart below is cast for the last exact return, at the birth location — it colors the whole ~12-year cycle it opened.",
                    )
                  : t(
                      "The chart below is cast for the last exact return, at the birth location — it colors the whole ~29-year cycle it opened.",
                    )}
              </p>
              <ChartWheel
                chart={r.chart}
                downloadName={`${r.planet} return`}
              />
            </>
          )}
        </section>
      ))}
    </div>
  );
}
