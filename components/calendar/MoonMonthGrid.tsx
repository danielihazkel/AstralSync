"use client";

import type { MoonDayCell, MoonMonth } from "@/lib/skyCalendar";
import { headlineEvent, type JewishDay } from "@/lib/jewishMonth";
import { SIGN_NAMES } from "@/components/format";
import { SIGN_GLYPH_CHARS } from "@/components/chart/glyphs";
import { useT } from "@/components/i18n/useT";
import { formatDate } from "@/lib/i18n/format";
import type { TFunction } from "@/lib/i18n/translate";
import type { UiLanguage } from "@/lib/appSettingsMeta";
import styles from "./calendar.module.css";

/** Short weekday names, Sunday first (4 Jan 2026 was a Sunday). */
function weekdays(lang: UiLanguage): string[] {
  return Array.from({ length: 7 }, (_, i) =>
    formatDate(lang, Date.UTC(2026, 0, 4 + i), {
      weekday: "short",
      timeZone: "UTC",
    }),
  );
}

function cellLabel(
  cell: MoonDayCell,
  jewish: JewishDay | undefined,
  t: TFunction,
): string {
  const parts = [
    t("{date}: Moon in {sign}", {
      date: cell.date,
      sign: t(SIGN_NAMES[cell.signAtNoon]),
    }),
    t("{pct}% lit", { pct: Math.round(cell.illumination * 100) }),
  ];
  if (jewish) {
    const headline = headlineEvent(jewish.events);
    parts.push(`${t(jewish.monthName)} ${jewish.hebrewDay}`);
    if (headline) parts.push(t.lang === "he" ? headline.titleHe : headline.title);
  }
  if (cell.quarter) parts.push(t(cell.quarter.name));
  if (cell.voc.length > 0) parts.push(t("void-of-course window"));
  if (cell.eclipses.length > 0) parts.push(t("eclipse"));
  return parts.join(", ");
}

export default function MoonMonthGrid({
  month,
  jewish,
  selected,
  onSelect,
}: {
  month: MoonMonth;
  /** The Jewish calendar for the month, once loaded (lib/jewishMonth). */
  jewish?: Record<string, JewishDay> | null;
  selected: string | null;
  onSelect: (date: string) => void;
}) {
  const t = useT();
  const firstWeekday = new Date(month.year, month.month - 1, 1).getDay();
  const todayKey = (() => {
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  })();

  return (
    <div>
      <div className={styles.weekdays} aria-hidden="true">
        {weekdays(t.lang).map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>
      <div className={styles.grid} role="grid" aria-label={t("Moon calendar")}>
        {Array.from({ length: firstWeekday }, (_, i) => (
          <span key={`blank-${i}`} aria-hidden="true" />
        ))}
        {month.days.map((cell) => {
          const hebrew = jewish?.[cell.date];
          const headline = hebrew ? headlineEvent(hebrew.events) : null;
          return (
            <button
              key={cell.date}
              type="button"
              className={[
                styles.cell,
                selected === cell.date ? styles.cellSelected : "",
                cell.date === todayKey ? styles.cellToday : "",
              ]
                .filter(Boolean)
                .join(" ")}
              aria-label={cellLabel(cell, hebrew, t)}
              aria-pressed={selected === cell.date}
              onClick={() => onSelect(cell.date)}
            >
              <span className={styles.dayNum}>
                {Number(cell.date.slice(8))}
                {hebrew && (
                  <span className={styles.hebrewDay} aria-hidden="true">
                    {hebrew.isFirstOfMonth ? `${t(hebrew.monthName)} ` : ""}
                    <span lang="he">{hebrew.hebrewDay}</span>
                  </span>
                )}
              </span>
              <span>
                <span className={styles.glyph} aria-hidden="true">
                  {SIGN_GLYPH_CHARS[cell.signAtNoon] + "\uFE0E"}
                </span>{" "}
                {Math.round(cell.illumination * 100)}%
              </span>
              {cell.quarter && (
                <span className={styles.quarter}>{t(cell.quarter.name)}</span>
              )}
              {cell.voc.length > 0 && <span className={styles.voc}>{t("v/c")}</span>}
              {cell.eclipses.length > 0 && (
                <span className={styles.eclipse}>{t("Eclipse")}</span>
              )}
              {headline && (
                <span
                  className={headline.major ? styles.yomTov : styles.jewishEvent}
                  aria-hidden="true"
                >
                  {t.lang === "he" ? headline.titleHe : headline.title}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
