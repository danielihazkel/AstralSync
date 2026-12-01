"use client";

import Link from "next/link";
import { MONTH_SHIFT_EVENT } from "@/lib/shortcuts";
import { useEffect, useState } from "react";
import type { MoonDayCell, MoonMonth } from "@/lib/skyCalendar";
import type { JewishDay } from "@/lib/jewishMonth";
import JewishDayEvents from "./JewishDayEvents";
import { SIGN_NAMES } from "@/components/format";
import DayPicker from "./DayPicker";
import MoonMonthGrid from "./MoonMonthGrid";
import { useTabList } from "@/components/useTabList";
import { buildIcs } from "@/lib/ics";
import { downloadIcs } from "@/components/downloadIcs";
import { jewishIcsEvents, moonMonthIcsEvents } from "./calendarIcsEvents";
import { dayTitle, eclipseText, stampOf, timeOf } from "./calendarFormat";
import { useT } from "@/components/i18n/useT";
import { formatDate } from "@/lib/i18n/format";
import styles from "./calendar.module.css";

const VIEWS = ["moon", "picker"] as const;

/** Run `work` when the main thread is idle; 200ms fallback where
 *  requestIdleCallback is unavailable (Safari). */
function scheduleIdle(work: () => void): { cancel: () => void } {
  if (typeof requestIdleCallback === "function") {
    const id = requestIdleCallback(() => work());
    return { cancel: () => cancelIdleCallback(id) };
  }
  const id = setTimeout(work, 200);
  return { cancel: () => clearTimeout(id) };
}

/** The /calendar page heading; the page itself is a server component
 *  (it exports static metadata), so the translated text lives here. */
export function SkyCalendarTitle() {
  const t = useT();
  return <h1>{t("Sky Calendar")}</h1>;
}

/**
 * The Sky Calendar: a month of Moon signs, phases, void-of-course windows
 * and eclipses, computed in-browser (lib/skyCalendar via dynamic import —
 * the Today-dashboard pattern) so it works offline. Months are memoized for
 * the session; a month costs up to ~1s of ephemeris work.
 */
export default function SkyCalendar() {
  const t = useT();
  const now = new Date();
  const [view, setView] = useState<"moon" | "picker">("moon");
  const [year, setYear] = useState(now.getFullYear());
  const [month1, setMonth1] = useState(now.getMonth() + 1);
  const [month, setMonth] = useState<MoonMonth | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [jewish, setJewish] = useState<Record<string, JewishDay> | null>(null);

  // The Jewish calendar: cheap (milliseconds), but hebcal is loaded on
  // demand like the ephemeris so it stays out of the first bundle.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const { currentJewishOptions, jewishMonth } = await import(
        "@/lib/jewishMonth"
      );
      if (cancelled) return;
      setJewish(jewishMonth(year, month1, currentJewishOptions()));
    })();
    return () => {
      cancelled = true;
    };
  }, [year, month1]);

  useEffect(() => {
    let cancelled = false;
    const idleHandles: Array<{ cancel: () => void }> = [];
    void (async () => {
      // Memoized at module level in lib/skyCalendar — shared with the
      // almanac page, survives unmount.
      const { computeMoonMonthCached, peekMoonMonth } = await import(
        "@/lib/skyCalendar"
      );
      let computed = peekMoonMonth(year, month1);
      if (!computed) {
        // Show the indicator and let it actually paint before the ~1s
        // synchronous compute blocks the main thread. Cache hits skip
        // this entirely — no flash on revisits.
        setMonth(null);
        await new Promise((resolve) => setTimeout(resolve, 0));
        if (cancelled) return;
        computed = computeMoonMonthCached(year, month1);
      }
      if (cancelled) return;
      setMonth(computed);
      // Warm the neighbours in idle time — one idle slot each — so ‹ / ›
      // navigation lands on a cache hit.
      for (const delta of [-1, 1]) {
        const d = new Date(year, month1 - 1 + delta, 1);
        idleHandles.push(
          scheduleIdle(() =>
            computeMoonMonthCached(d.getFullYear(), d.getMonth() + 1),
          ),
        );
      }
    })();
    return () => {
      cancelled = true;
      for (const h of idleHandles) h.cancel();
    };
  }, [year, month1]);

  function shiftMonth(delta: number) {
    const d = new Date(year, month1 - 1 + delta, 1);
    setYear(d.getFullYear());
    setMonth1(d.getMonth() + 1);
    setSelected(null);
  }

  // The global "[" / "]" shortcuts page months via a window event; no dep
  // array — re-subscribing keeps the closure's month state fresh.
  useEffect(() => {
    const on = (e: Event) =>
      shiftMonth((e as CustomEvent<{ delta: number }>).detail.delta);
    window.addEventListener(MONTH_SHIFT_EVENT, on);
    return () => window.removeEventListener(MONTH_SHIFT_EVENT, on);
  });

  const monthLabel = formatDate(t.lang, new Date(year, month1 - 1, 1), {
    month: "long",
    year: "numeric",
  });
  // The exported calendar's name stays English like its events.
  const icsMonthLabel = formatDate("en", new Date(year, month1 - 1, 1), {
    month: "long",
    year: "numeric",
  });

  const selectedCell =
    month?.days.find((d) => d.date === selected) ?? null;

  const { getTabProps, getPanelProps } = useTabList({
    count: VIEWS.length,
    selected: VIEWS.indexOf(view),
    onSelect: (i) => setView(VIEWS[i]),
    idBase: "calendar-view",
  });
  const panelProps = getPanelProps(VIEWS.indexOf(view));
  const viewSwitch = (
    <div
      className={styles.viewSwitch}
      role="tablist"
      aria-label={t("Calendar view")}
    >
      <button {...getTabProps(0)}>{t("Moon")}</button>
      <button {...getTabProps(1)}>{t("Day picker")}</button>
    </div>
  );

  if (view === "picker") {
    return (
      <div className={styles.panel}>
        {viewSwitch}
        <div {...panelProps} className={styles.tabPanel}>
          <DayPicker />
        </div>
      </div>
    );
  }

  return (
    <div className={styles.panel}>
      {viewSwitch}
      <div {...panelProps} className={styles.tabPanel}>
      <div className={styles.controls}>
        <span className={styles.monthLabel}>{monthLabel}</span>
        <span>
          <button onClick={() => shiftMonth(-1)} aria-label={t("Previous month")}>
            ‹
          </button>{" "}
          <button
            onClick={() => {
              setYear(now.getFullYear());
              setMonth1(now.getMonth() + 1);
              setSelected(null);
            }}
          >
            {t("This month")}
          </button>{" "}
          <button onClick={() => shiftMonth(1)} aria-label={t("Next month")}>
            ›
          </button>{" "}
          {month !== null && (
            <button
              onClick={() =>
                downloadIcs(
                  buildIcs(moonMonthIcsEvents(month, t), {
                    calName: `AstralSync sky — ${icsMonthLabel}`,
                  }),
                  `astralsync-sky-${year}-${String(month1).padStart(2, "0")}`,
                )
              }
            >
              {t("Export .ics")}
            </button>
          )}{" "}
          {jewish !== null && (
            <button
              onClick={() =>
                downloadIcs(
                  buildIcs(
                    jewishIcsEvents(
                      Object.values(jewish).flatMap((d) => d.events),
                      t,
                    ),
                    { calName: `AstralSync Jewish calendar — ${icsMonthLabel}` },
                  ),
                  `astralsync-jewish-${year}-${String(month1).padStart(2, "0")}`,
                )
              }
            >
              {t("Jewish calendar .ics")}
            </button>
          )}
        </span>
      </div>

      {month === null ? (
        <p className={styles.muted}>{t("Computing the month’s sky…")}</p>
      ) : (
        <>
          <MoonMonthGrid
            month={month}
            jewish={jewish}
            selected={selected}
            onSelect={(d) => setSelected(d === selected ? null : d)}
          />
          {selectedCell && (
            <DayDetail cell={selectedCell} jewish={jewish?.[selectedCell.date] ?? null} />
          )}
          <p className={styles.muted}>
            {t(
              "Times are shown in your device’s timezone. “v/c” marks a void-of-course window: the Moon perfects no further major aspect before leaving its sign.",
            )}
          </p>
        </>
      )}
      </div>
    </div>
  );
}

function DayDetail({
  cell,
  jewish,
}: {
  cell: MoonDayCell;
  jewish: JewishDay | null;
}) {
  const t = useT();
  const lang = t.lang;
  return (
    <section
      className={styles.detail}
      aria-label={t("Details for {date}", { date: cell.date })}
    >
      <h2 className={styles.detailTitle}>{dayTitle(cell.date, lang)}</h2>
      <p>
        {t("Moon in {sign} at noon, {pct}% illuminated.", {
          sign: t(SIGN_NAMES[cell.signAtNoon]),
          pct: Math.round(cell.illumination * 100),
        })}
      </p>
      <ul className={styles.eventList}>
        {cell.quarter && (
          <li>
            <span className={styles.time}>{timeOf(cell.quarter.utc, lang)}</span>{" "}
            {t(cell.quarter.name)}
          </li>
        )}
        {cell.ingresses.map((i) => (
          <li key={i.utc}>
            <span className={styles.time}>{timeOf(i.utc, lang)}</span>{" "}
            {t("Moon enters {sign}", { sign: t(SIGN_NAMES[i.sign]) })}
          </li>
        ))}
        {cell.voc.map((w) => (
          <li key={w.untilUtc} className={styles.voc}>
            {t("Void of course {from} → {until} (then {sign})", {
              from: stampOf(w.fromUtc, lang),
              until: stampOf(w.untilUtc, lang),
              sign: t(SIGN_NAMES[w.nextSign]),
            })}
          </li>
        ))}
        {cell.eclipses.map((e) => (
          <li key={e.peakUtc} className={styles.eclipse}>
            <span className={styles.time}>{timeOf(e.peakUtc, lang)}</span>{" "}
            {eclipseText(t, e)}
          </li>
        ))}
      </ul>
      {jewish && <JewishDayEvents day={jewish} />}
      <Link href={`/calendar/day?date=${cell.date}`}>{t("Full day view →")}</Link>
    </section>
  );
}
