"use client";

import { canReachApi } from "@/lib/connectivity";
import { useEffect, useState } from "react";
import type { CrossAspect, Placement } from "@astralsync/astro-core";
import Link from "next/link";
import { localNoonIso, momentHref, skyHref } from "@/components/atDate";
import { PLANET_NAMES, POINT_NAMES, SIGN_NAMES, ordinalHouse } from "@/components/format";
import Markdown from "@/components/Markdown";
import {
  TransitAspectList,
  TransitPositionsTable,
  type TransitProse,
} from "@/components/transits/TransitTables";
import {
  filterAspectsForPrecision,
  filterPlacementsForPrecision,
  timeLordLines,
  type EventCyclesInput,
  type TimeLordLine,
} from "@/lib/eventSky";
import { eventNumerology } from "@/lib/eventNumerology";
import type { LifeEventPrecision } from "@/lib/lifeEventMeta";
import { useT } from "@/components/i18n/useT";
import type { TFunction } from "@/lib/i18n/translate";
import styles from "./lifeEvents.module.css";

/**
 * "What was happening in the chart when this happened."
 *
 * Every technique here already existed and both routes have always taken
 * `?at=` — this is the surface that finally asks them about a date the user
 * cared about rather than about today. Fetched on expand, never up front: a
 * profile can hold 200 events and prefetching all of them would be 400
 * requests nobody asked for.
 */

type Sky = {
  placements: Placement[];
  crossAspects: CrossAspect[];
  natal: { isSolarChart: boolean; moonUncertain?: boolean };
  /** The transits route's authored prose per aspect, as on the Transits
   *  tab. */
  prose?: TransitProse;
};

type State =
  | { kind: "loading" }
  | { kind: "data"; sky: Sky; cycles: EventCyclesInput }
  | { kind: "offline" }
  | { kind: "error" };

/** Firdaria lords include the nodes, which live in POINT_NAMES. */
function lordName(t: TFunction, lord: string): string {
  if (lord === "north_node" || lord === "south_node") return t(POINT_NAMES[lord]);
  const name = PLANET_NAMES[lord as keyof typeof PLANET_NAMES];
  return name ? t(name) : lord;
}

function signName(t: TFunction, sign: string): string {
  const name = SIGN_NAMES[sign as keyof typeof SIGN_NAMES];
  return name ? t(name) : sign;
}

/** Why the sky is thinned for an event dated only to a month or year. */
function precisionCaveat(t: TFunction, precision: LifeEventPrecision): string | null {
  if (precision === "day") return null;
  return precision === "month"
    ? t(
        "Dated to the month, so the sky here is the month's starting day. The Moon, Sun, Mercury, Venus and Mars move too far in a month for their positions to mean anything — they are hidden. The slower planets and the time-lords below barely move, so they still hold.",
      )
    : t(
        "Dated to the year, so the sky here is the year's starting day. The Moon, Sun, Mercury, Venus and Mars move too far in a year for their positions to mean anything — they are hidden. The slower planets and the time-lords below barely move, so they still hold.",
      );
}

/** The section's authored prose, folded — the event block is already an
 *  expander, so the reading stays one click away. */
function LordProse({ entry }: { entry?: { title: string; bodyMd: string } }) {
  if (!entry) return null;
  return (
    <details className={styles.lordProse}>
      <summary>{entry.title}</summary>
      <Markdown md={entry.bodyMd} />
    </details>
  );
}

function TimeLordRow({
  line,
  prose,
}: {
  line: TimeLordLine;
  prose: EventCyclesInput["prose"];
}) {
  const t = useT();
  switch (line.kind) {
    case "profection":
      return (
        <div className={styles.lordRow}>
          <dt>{t("Annual profection")}</dt>
          <dd>
            {t("{house} house in {sign} — {lord} lord of the year", {
              house: ordinalHouse(line.house, t.lang),
              sign: signName(t, line.sign),
              lord: lordName(t, line.lord),
            })}
            <span className={styles.muted}> · {t("age {age}", { age: line.age })}</span>
            <LordProse entry={prose?.profection} />
          </dd>
        </div>
      );
    case "firdaria":
      return (
        <div className={styles.lordRow}>
          <dt>{t("Firdaria")}</dt>
          <dd>
            {lordName(t, line.major)}
            {line.sub ? ` / ${lordName(t, line.sub)}` : ""}
            {line.secondCycle && (
              <span className={styles.muted}> · {t("second cycle")}</span>
            )}
            <LordProse entry={prose?.firdaria} />
          </dd>
        </div>
      );
    case "releasing": {
      const marks = [
        line.peak ? t("peak period") : null,
        line.loosedBond ? t("loosed the bond") : null,
      ].filter(Boolean);
      return (
        <div className={styles.lordRow}>
          <dt>
            {line.lot === "fortune"
              ? t("Releasing from Fortune")
              : t("Releasing from Spirit")}
          </dt>
          <dd>
            {signName(t, line.sign)} ({lordName(t, line.lord)})
            {line.subSign ? ` → ${signName(t, line.subSign)}` : ""}
            {marks.length > 0 && (
              <span className={styles.muted}> · {marks.join(", ")}</span>
            )}
          </dd>
        </div>
      );
    }
    case "progressed-sun":
      return (
        <div className={styles.lordRow}>
          <dt>{t("Progressed Sun")}</dt>
          <dd>
            {signName(t, line.sign)}
            <LordProse entry={prose?.progressedSun} />
          </dd>
        </div>
      );
  }
}

export default function EventSky({
  profileId,
  birthDate,
  eventDate,
  precision,
}: {
  profileId: number;
  /** Civil birth date "YYYY-MM-DD" — the numerology timing's input. */
  birthDate: string;
  /** Canonical "YYYY-MM-DD" (day 01 for month precision, Jan 01 for year). */
  eventDate: string;
  precision: LifeEventPrecision;
}) {
  const t = useT();
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!canReachApi()) {
        setState({ kind: "offline" });
        return;
      }
      const at = encodeURIComponent(localNoonIso(eventDate));
      try {
        const [tRes, cRes] = await Promise.all([
          fetch(`/api/transits/${profileId}?at=${at}`),
          fetch(`/api/cycles/${profileId}?at=${at}`),
        ]);
        if (cancelled) return;
        if (!tRes.ok || !cRes.ok) {
          setState({ kind: "error" });
          return;
        }
        setState({
          kind: "data",
          sky: (await tRes.json()) as Sky,
          cycles: (await cRes.json()) as EventCyclesInput,
        });
      } catch {
        // sw.js never intercepts /api/*, so this is a real network failure.
        if (!cancelled) setState({ kind: "offline" });
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [profileId, eventDate]);

  if (state.kind === "loading") {
    return <p className={styles.muted}>{t("Casting the sky for that day…")}</p>;
  }
  if (state.kind === "offline") {
    return (
      <p className={styles.muted}>
        {t("The sky for a past date is computed fresh and needs a connection.")}
      </p>
    );
  }
  if (state.kind === "error") {
    return (
      <p className={styles.muted}>
        {t("Could not compute the sky for that date.")}
      </p>
    );
  }

  const { sky, cycles } = state;
  const caveat = precisionCaveat(t, precision);
  const placements = filterPlacementsForPrecision(sky.placements, precision);
  const aspects = filterAspectsForPrecision(sky.crossAspects, precision);
  const lords = timeLordLines(cycles);
  const numerology = eventNumerology(birthDate, { eventDate, precision });
  const showHouses = !sky.natal.isSolarChart;

  return (
    <div className={styles.eventSky}>
      {caveat && <p className={styles.muted}>{caveat}</p>}
      <p className={styles.muted}>
        {t("Open this day in")}{" "}
        <Link href={momentHref(profileId, "transits", eventDate)}>{t("Transits")}</Link>{" "}
        {t("or")}{" "}
        <Link href={momentHref(profileId, "cycles", eventDate)}>{t("Cycles")}</Link>
        {precision === "day" && (
          <>
            {" "}
            — {t("or")}{" "}
            <Link href={skyHref(eventDate)}>{t("cast the day’s full chart")}</Link>
          </>
        )}
      </p>

      <section aria-label={t("Time lords at this event")}>
        <h4 className={styles.skyHeading}>{t("Who was in charge")}</h4>
        <dl className={styles.lordList}>
          {lords.map((line, i) => (
            <TimeLordRow key={`${line.kind}-${i}`} line={line} prose={cycles.prose} />
          ))}
          <div className={styles.lordRow}>
            <dt>{t("Personal year")}</dt>
            <dd>{numerology.personalYear.value}</dd>
          </div>
          <div className={styles.lordRow}>
            <dt>{t("Pinnacle")}</dt>
            <dd>
              {numerology.pinnacle ? (
                <>
                  {t("{pinnacle}, challenge {challenge}", {
                    pinnacle: numerology.pinnacle.number.value,
                    challenge: numerology.pinnacle.challenge,
                  })}
                  <span className={styles.muted}>
                    {" "}
                    · {t("chapter {index} of 4", { index: numerology.pinnacle.index })}
                  </span>
                </>
              ) : (
                <span className={styles.muted}>
                  {precision === "year"
                    ? t("a pinnacle changes within this year — add the day to know which")
                    : t("a pinnacle changes within this month — add the day to know which")}
                </span>
              )}
            </dd>
          </div>
        </dl>
      </section>

      <section aria-label={t("Transits at this event")}>
        <h4 className={styles.skyHeading}>{t("Transits to the natal chart")}</h4>
        <TransitAspectList
          aspects={aspects}
          prose={sky.prose}
          moonUncertain={false}
          moonReason=""
          emptyText={
            precision === "day"
              ? t("Nothing within orb that day.")
              : t("No slow-planet contacts within orb.")
          }
        />
      </section>

      <section aria-label={t("Positions at this event")}>
        <h4 className={styles.skyHeading}>{t("Where the planets were")}</h4>
        <TransitPositionsTable
          placements={placements}
          showHouses={showHouses}
          positionHeader={t("Position")}
          houseHeader={t("Natal house")}
        />
      </section>
    </div>
  );
}
