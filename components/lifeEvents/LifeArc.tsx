"use client";

import { useMemo, useState } from "react";
import { PLANET_NAMES, POINT_NAMES, SIGN_NAMES, ordinalHouse } from "@/components/format";
import {
  LIFE_EVENT_CATEGORY_LABELS,
  formatEventDate,
} from "@/lib/lifeEventMeta";
import {
  arcScale,
  decadeTicks,
  personalYearBands,
  pinnacleBands,
  placeBands,
  placeEvents,
  profectionBands,
  type ArcBand,
  type ArcEvent,
} from "@/lib/lifeArc";
import { useT } from "@/components/i18n/useT";
import type { TFunction } from "@/lib/i18n/translate";
import styles from "./lifeArc.module.css";

/**
 * The life arc: recorded events pinned against the time-lord periods that
 * were running underneath them.
 *
 * Separately, releasing periods, firdaria periods, profection years,
 * numerology's pinnacles and personal years, and the user's own events are
 * six lists of dates. On one axis they become the
 * question this app exists to answer — whether the system describes what
 * actually happened. Every band is labelled with the technique that produced
 * it, so it stays a reading aid rather than a decorative stripe.
 *
 * All arithmetic lives in lib/lifeArc (pure, unit-tested); this renders it.
 */

/** Which technique a row shows — the label is display text, this is logic. */
type RowKind = "releasing" | "firdaria" | "profection" | "pinnacle" | "personal";

function lordName(t: TFunction, lord: string): string {
  if (lord === "north_node" || lord === "south_node") return t(POINT_NAMES[lord]);
  const name = PLANET_NAMES[lord as keyof typeof PLANET_NAMES];
  return name ? t(name) : lord;
}

function signName(t: TFunction, sign: string): string {
  const name = SIGN_NAMES[sign as keyof typeof SIGN_NAMES];
  return name ? t(name) : sign;
}

export interface LifeArcPeriods {
  releasing: {
    sign: string;
    lord: string;
    startUtc: string;
    endUtc: string;
    peak: boolean;
    loosedBond: boolean;
  }[];
  firdaria: { lord: string; startUtc: string; endUtc: string }[];
}

export default function LifeArc({
  birthUtc,
  birthDate,
  events,
  periods,
}: {
  birthUtc: string;
  /** Civil birth date "YYYY-MM-DD": numerology counts from the calendar
   *  date, which can differ from the UTC instant's date. */
  birthDate: string;
  events: ArcEvent[];
  /** Null on a solar chart: releasing, firdaria and profections all need an
   *  Ascendant, so the arc degrades to events on a bare timeline. */
  periods: LifeArcPeriods | null;
}) {
  const t = useT();
  const [active, setActive] = useState<number | null>(null);

  const model = useMemo(() => {
    const scale = arcScale(birthUtc, events);
    const [year, month, day] = birthDate.split("-").map(Number);
    const civil = { year, month, day };
    const releasing: ArcBand[] = (periods?.releasing ?? []).map((p) => ({
      key: p.sign,
      lord: p.lord,
      startUtc: p.startUtc,
      endUtc: p.endUtc,
      peak: p.peak,
      loosedBond: p.loosedBond,
    }));
    const firdaria: ArcBand[] = (periods?.firdaria ?? []).map((p) => ({
      key: p.lord,
      startUtc: p.startUtc,
      endUtc: p.endUtc,
    }));
    return {
      scale,
      ticks: decadeTicks(birthUtc, scale),
      releasing: placeBands(releasing, scale),
      firdaria: placeBands(firdaria, scale),
      profections: periods ? placeBands(profectionBands(birthUtc, scale), scale) : [],
      // Numerology needs only the date, so these rows stay on solar charts.
      pinnacles: placeBands(pinnacleBands(birthUtc, civil, scale), scale),
      personalYears: placeBands(personalYearBands(civil, scale), scale),
      events: placeEvents(events, scale),
    };
  }, [birthUtc, birthDate, events, periods]);

  const pct = (n: number) => `${(n * 100).toFixed(3)}%`;
  const activeEvent = model.events.find((e) => e.id === active) ?? null;

  const rows: {
    kind: RowKind;
    label: string;
    hint: string;
    bands: typeof model.releasing;
  }[] = [
    {
      kind: "releasing",
      label: t("Releasing (Fortune)"),
      hint: t("Zodiacal releasing from the Lot of Fortune — general periods"),
      bands: model.releasing,
    },
    {
      kind: "firdaria",
      label: t("Firdaria"),
      hint: t("Persian time-lords, the 75-year wheel"),
      bands: model.firdaria,
    },
    {
      kind: "profection",
      label: t("Profection"),
      hint: t("Annual profection — the house the year counts to"),
      bands: model.profections,
    },
    {
      kind: "pinnacle",
      label: t("Pinnacle"),
      hint: t("Numerology pinnacles — the four long chapters, with their challenges"),
      bands: model.pinnacles,
    },
    {
      kind: "personal",
      label: t("Personal year"),
      hint: t("Numerology personal years — the nine-year cycle, January to January"),
      bands: model.personalYears,
    },
  ];

  return (
    <div className={styles.arc}>
      {!periods && (
        <p className={styles.muted}>
          {t(
            "This is a solar chart, so there is no Ascendant to profect from and no lots to release from — the arc shows your events against the numerology cycles, which need only the birth date.",
          )}
        </p>
      )}

      <div className={styles.axis} aria-hidden="true">
        {model.ticks.map((t) => (
          <span key={t.age} className={styles.tick} style={{ left: pct(t.x) }}>
            {t.age}
          </span>
        ))}
      </div>

      {rows.map(
        (row) =>
          row.bands.length > 0 && (
            <div className={styles.row} key={row.kind}>
              <span className={styles.rowLabel} title={row.hint}>
                {row.label}
              </span>
              <div className={styles.track}>
                {row.bands.map((b, i) => (
                  <span
                    key={`${b.key}-${b.startUtc}-${i}`}
                    className={[
                      styles.band,
                      b.peak ? styles.peak : "",
                      b.loosedBond ? styles.loosed : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    style={{ left: pct(b.x), width: pct(b.width) }}
                    title={bandTitle(t, row.kind, b)}
                  >
                    <span className={styles.bandText}>
                      {bandShort(t, row.kind, b)}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          ),
      )}

      <div className={styles.row}>
        <span className={styles.rowLabel}>{t("Your events")}</span>
        <div className={styles.track}>
          {model.events.map((e) => (
            <button
              key={e.id}
              className={
                e.id === active ? `${styles.pin} ${styles.pinActive}` : styles.pin
              }
              style={{ left: pct(e.x) }}
              aria-pressed={e.id === active}
              onClick={() => setActive((v) => (v === e.id ? null : e.id))}
            >
              <span className={styles.srOnly}>
                <bdi>{e.title}</bdi>, {formatEventDate(e.eventDate, e.precision, t.lang)}
              </span>
            </button>
          ))}
        </div>
      </div>

      <p className={styles.caption} role="status">
        {activeEvent ? (
          <>
            <strong>{activeEvent.title}</strong> ·{" "}
            {formatEventDate(activeEvent.eventDate, activeEvent.precision, t.lang)} ·{" "}
            {t(LIFE_EVENT_CATEGORY_LABELS[activeEvent.category])}
          </>
        ) : (
          t("Select a pin to name the event. Hover a band for its period.")
        )}
      </p>
    </div>
  );
}

function bandShort(t: TFunction, kind: RowKind, b: ArcBand): string {
  if (kind === "profection" || kind === "personal") return b.key;
  if (kind === "pinnacle") {
    return t("{pinnacle} · c{challenge}", { pinnacle: b.key, challenge: b.lord ?? "" });
  }
  if (kind === "firdaria") return lordName(t, b.key);
  return signName(t, b.key);
}

function bandTitle(t: TFunction, kind: RowKind, b: ArcBand): string {
  const span = `${new Date(b.startUtc).getUTCFullYear()}–${new Date(b.endUtc).getUTCFullYear()}`;
  if (kind === "profection") {
    return t("{house}-house profection year ({span})", {
      house: ordinalHouse(Number(b.key), t.lang),
      span,
    });
  }
  if (kind === "firdaria") {
    return t("{lord} firdaria period ({span})", { lord: lordName(t, b.key), span });
  }
  if (kind === "pinnacle") {
    return t("Pinnacle {pinnacle}, challenge {challenge} ({span})", {
      pinnacle: b.key,
      challenge: b.lord ?? "",
      span,
    });
  }
  if (kind === "personal") {
    return t("Personal year {number} ({year})", {
      number: b.key,
      year: new Date(b.startUtc).getUTCFullYear(),
    });
  }
  const marks = [b.peak ? t("peak period") : null, b.loosedBond ? t("loosed the bond") : null]
    .filter(Boolean)
    .join(", ");
  const base = b.lord
    ? t("Releasing in {sign}, ruled by {lord} ({span})", {
        sign: signName(t, b.key),
        lord: lordName(t, b.lord),
        span,
      })
    : t("Releasing in {sign} ({span})", { sign: signName(t, b.key), span });
  return marks ? `${base} — ${marks}` : base;
}
