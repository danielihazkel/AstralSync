"use client";

import { canReachApi } from "@/lib/connectivity";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { SIGNS } from "@astralsync/astro-core";
import type {
  TransitCalendarData,
  TransitCalendarEvent,
} from "@/lib/transitCalendar";
import { loadOrbSettings } from "@/lib/orbSettings";
import { tzQueryPart } from "@/components/atDate";
import { MONTH_SHIFT_EVENT } from "@/lib/shortcuts";
import PrintButton from "@/components/print/PrintButton";
import {
  ASPECT_NAMES,
  PLANET_NAMES,
  SIGN_NAMES,
  formatDegreeInSign,
} from "@/components/format";
import { PLANET_GLYPH_CHARS } from "@/components/chart/glyphs";
import { buildIcs } from "@/lib/ics";
import { describeEclipseContacts } from "@/lib/eclipseContacts";
import { downloadIcs } from "@/components/downloadIcs";
import { useT } from "@/components/i18n/useT";
import type { TFunction } from "@/lib/i18n/translate";
import { formatDate } from "@/lib/i18n/format";
import { transitMonthIcsEvents } from "./transitIcsEvents";
import { slotVars, withSlots } from "./slotText";
import styles from "./transits.module.css";

type State =
  | { kind: "loading" }
  | { kind: "data"; data: TransitCalendarData }
  | { kind: "offline" }
  | { kind: "error" };

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function monthRange(year: number, month0: number): { from: string; to: string } {
  const last = new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate();
  return {
    from: `${year}-${pad(month0 + 1)}-01`,
    to: `${year}-${pad(month0 + 1)}-${pad(last)}`,
  };
}

function localDayKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function timeOf(iso: string, t: TFunction): string {
  return formatDate(t.lang, iso, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** "Total solar eclipse at 12°04′ Aries" — one literal key per kind × type. */
export function eclipseLabel(
  kind: "solar" | "lunar",
  type: "total" | "partial" | "annular" | "penumbral",
  position: string,
  t: TFunction,
): string {
  const vars = { position };
  if (kind === "solar") {
    switch (type) {
      case "total":
        return t("Total solar eclipse at {position}", vars);
      case "partial":
        return t("Partial solar eclipse at {position}", vars);
      case "annular":
        return t("Annular solar eclipse at {position}", vars);
      case "penumbral":
        return t("Penumbral solar eclipse at {position}", vars);
    }
  }
  switch (type) {
    case "total":
      return t("Total lunar eclipse at {position}", vars);
    case "partial":
      return t("Partial lunar eclipse at {position}", vars);
    case "annular":
      return t("Annular lunar eclipse at {position}", vars);
    case "penumbral":
      return t("Penumbral lunar eclipse at {position}", vars);
  }
}

function eventLine(e: TransitCalendarEvent, t: TFunction): React.ReactNode {
  switch (e.kind) {
    case "aspect":
      return (
        <>
          {withSlots(
            t("{a} {aspect} natal {b}", {
              aspect: t(ASPECT_NAMES[e.type]).toLowerCase(),
              ...slotVars("a", "b"),
            }),
            {
              a: (
                <>
                  <span className={styles.glyph} aria-hidden="true">
                    {PLANET_GLYPH_CHARS[e.a]}
                  </span>
                  {t(PLANET_NAMES[e.a])}
                  {e.retrograde && <span className={styles.retro}> ℞</span>}
                </>
              ),
              b: (
                <>
                  <span className={styles.glyph} aria-hidden="true">
                    {PLANET_GLYPH_CHARS[e.b]}
                  </span>
                  {t(PLANET_NAMES[e.b])}
                </>
              ),
            },
          )}
          {e.pass.of > 1 && (
            <span className={styles.orb}>
              {" "}
              {t("(pass {n} of {of})", { n: e.pass.n, of: e.pass.of })}
            </span>
          )}
        </>
      );
    case "ingress": {
      const planet = (
        <>
          <span className={styles.glyph} aria-hidden="true">
            {PLANET_GLYPH_CHARS[e.planet]}
          </span>
          {t(PLANET_NAMES[e.planet])}
        </>
      );
      const sign = t(SIGN_NAMES[SIGNS[e.signIndex]]);
      return withSlots(
        e.retrograde
          ? t("{planet} ℞ re-enters {sign}", { sign, ...slotVars("planet") })
          : t("{planet} enters {sign}", { sign, ...slotVars("planet") }),
        { planet },
      );
    }
    case "station": {
      const planet = (
        <>
          <span className={styles.glyph} aria-hidden="true">
            {PLANET_GLYPH_CHARS[e.planet]}
          </span>
          {t(PLANET_NAMES[e.planet])}
        </>
      );
      return withSlots(
        e.direction === "retrograde"
          ? t("{planet} stations retrograde", slotVars("planet"))
          : t("{planet} stations direct", slotVars("planet")),
        { planet },
      );
    }
    case "eclipse": {
      const ec = e.eclipse;
      return (
        <>
          {eclipseLabel(
            ec.kind,
            ec.type,
            `${formatDegreeInSign(ec.degreeInSign)} ${t(SIGN_NAMES[ec.sign])}`,
            t,
          )}
          {e.contacts.length > 0 && (
            <strong> — {describeEclipseContacts(e.contacts)}</strong>
          )}
        </>
      );
    }
  }
}

/**
 * The Transits tab's "Calendar" view: exact transit events for one month —
 * aspect perfections against the natal chart, sign ingresses, stations and
 * eclipses. Times are shown in the browser's timezone; the scan itself runs
 * on UTC day boundaries.
 */
export default function TransitCalendarView({
  profileId,
}: {
  profileId: number;
}) {
  const t = useT();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month0, setMonth0] = useState(now.getMonth());
  const [state, setState] = useState<State>({ kind: "loading" });
  // Journal note counts per civil date for the month — the calendar's
  // link back to "what I wrote that day". Best effort: a failed fetch just
  // shows no note markers.
  const [noteCounts, setNoteCounts] = useState<Map<string, number>>(new Map());

  const load = useCallback(async () => {
    if (!canReachApi()) {
      setState({ kind: "offline" });
      return;
    }
    setState({ kind: "loading" });
    const { from, to } = monthRange(year, month0);
    const minors = loadOrbSettings().includeMinors ? "&minors=1" : "";
    let res: Response;
    try {
      res = await fetch(
        `/api/transits/${profileId}/calendar?from=${from}&to=${to}${minors}${tzQueryPart()}`,
      );
    } catch {
      setState({ kind: "offline" });
      return;
    }
    if (!res.ok) {
      setState({ kind: "error" });
      return;
    }
    setState({ kind: "data", data: await res.json() });
    try {
      const notes = await fetch(
        `/api/profiles/${profileId}/journal?from=${from}&to=${to}`,
      );
      if (notes.ok) {
        const body = (await notes.json()) as {
          entries: Array<{ entryDate: string }>;
        };
        const counts = new Map<string, number>();
        for (const e of body.entries) {
          counts.set(e.entryDate, (counts.get(e.entryDate) ?? 0) + 1);
        }
        setNoteCounts(counts);
      }
    } catch {
      // Markers are optional.
    }
  }, [profileId, year, month0]);

  useEffect(() => {
    void load();
  }, [load]);

  // Auto-retry once connectivity returns (same stance as the Now view).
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

  function shiftMonth(delta: number) {
    const d = new Date(year, month0 + delta, 1);
    setYear(d.getFullYear());
    setMonth0(d.getMonth());
  }

  // The global "[" / "]" shortcuts page months via a window event; no dep
  // array — re-subscribing keeps the closure's month state fresh.
  useEffect(() => {
    const on = (e: Event) =>
      shiftMonth((e as CustomEvent<{ delta: number }>).detail.delta);
    window.addEventListener(MONTH_SHIFT_EVENT, on);
    return () => window.removeEventListener(MONTH_SHIFT_EVENT, on);
  });

  const monthLabel = formatDate(t.lang, new Date(year, month0, 1), {
    month: "long",
    year: "numeric",
  });
  // The .ics export stays English (its event summaries are English too).
  const icsMonthLabel = formatDate("en", new Date(year, month0, 1), {
    month: "long",
    year: "numeric",
  });

  return (
    <div className={styles.panel}>
      <div className={styles.asOfRow}>
        <h3 className={styles.sectionTitle}>{monthLabel}</h3>
        <span>
          <button
            onClick={() => shiftMonth(-1)}
            aria-label={t("Previous month")}
          >
            ‹
          </button>{" "}
          <button
            onClick={() => {
              setYear(now.getFullYear());
              setMonth0(now.getMonth());
            }}
          >
            {t("This month")}
          </button>{" "}
          <button onClick={() => shiftMonth(1)} aria-label={t("Next month")}>
            ›
          </button>{" "}
          {state.kind === "data" && state.data.events.length > 0 && (
            <button
              onClick={() =>
                downloadIcs(
                  buildIcs(transitMonthIcsEvents(state.data), {
                    calName: `AstralSync transits — ${icsMonthLabel}`,
                  }),
                  `astralsync-transits-${year}-${pad(month0 + 1)}`,
                )
              }
            >
              {t("Export .ics")}
            </button>
          )}{" "}
          <PrintButton />
        </span>
      </div>

      {state.kind === "loading" && (
        <p className={styles.muted}>{t("Scanning the month’s transits…")}</p>
      )}
      {state.kind === "offline" && (
        <div className={styles.notice} role="status">
          <p>
            {t(
              "The transit calendar needs a live connection — it is scanned fresh and never stored.",
            )}
          </p>
          <button onClick={() => void load()}>{t("Retry")}</button>
        </div>
      )}
      {state.kind === "error" && (
        <div className={styles.notice} role="status">
          <p>{t("Could not scan this month right now.")}</p>
          <button onClick={() => void load()}>{t("Retry")}</button>
        </div>
      )}

      {state.kind === "data" && (
        <MonthEvents
          data={state.data}
          profileId={profileId}
          noteCounts={noteCounts}
        />
      )}
    </div>
  );
}

/** Deep link into the Journal tab for one civil date. */
function journalHref(profileId: number, day: string): string {
  return `/profile?id=${profileId}&tab=journal&date=${day}`;
}

function MonthEvents({
  data,
  profileId,
  noteCounts,
}: {
  data: TransitCalendarData;
  profileId: number;
  noteCounts: Map<string, number>;
}) {
  const t = useT();
  if (data.events.length === 0) {
    return (
      <p className={styles.muted}>
        {t(
          "No exact transit events this month (the transiting Moon is not tracked here).",
        )}
      </p>
    );
  }

  const days = new Map<string, TransitCalendarEvent[]>();
  for (const e of data.events) {
    const key = localDayKey(e.utc);
    const list = days.get(key) ?? [];
    list.push(e);
    days.set(key, list);
  }

  return (
    <div>
      {data.natal.moonUncertain && (
        <p className={styles.muted}>
          {t(
            "Events involving the natal Moon are approximate — the birth time is not exact.",
          )}
        </p>
      )}
      {[...days.entries()].map(([day, events]) => (
        <section key={day} aria-label={day}>
          <h4 className={styles.sectionTitle}>
            {formatDate(t.lang, new Date(`${day}T12:00:00`), {
              weekday: "short",
              month: "short",
              day: "numeric",
            })}{" "}
            <Link
              href={journalHref(profileId, day)}
              className={styles.orb}
              title={
                noteCounts.has(day)
                  ? t("Open this day's journal notes")
                  : t("Write a journal note about this day")
              }
            >
              {noteCounts.has(day)
                ? t.n(noteCounts.get(day)!, "✎ {count} note", "✎ {count} notes")
                : t("✎ note")}
            </Link>
          </h4>
          <ul className={styles.aspectList}>
            {events.map((e, i) => (
              <li key={i}>
                <span className={styles.orb}>{timeOf(e.utc, t)}</span>{" "}
                {eventLine(e, t)}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
