import type { AlmanacDay } from "@/lib/almanac";
import type { ElectionalDay } from "@/lib/electional";
import type { JewishEvent } from "@astralsync/hebrew-core";
import type { IcsEvent } from "@/lib/ics";
import { icsUtcStamp } from "@/lib/ics";
import { makeT, type TFunction } from "@/lib/i18n/translate";
import type { MoonMonth } from "@/lib/skyCalendar";
import { eclipseLabel } from "@/components/eclipseLabel";
import {
  CLASSICAL_PLANET_LABELS,
  MAJOR_ANGLE_NAMES,
  PLANET_NAMES,
  SIGN_NAMES,
  formatDegreeInSign,
} from "@/components/format";

/**
 * Pure MoonMonth/ElectionalDay → IcsEvent mappers. They live in components/
 * (not lib/) because they lean on the UI's label maps; summaries mirror the
 * phrasing the calendar views render — and are written in the language of
 * `t` (English by default) — so an imported calendar reads like the app.
 * UIDs never depend on the language: re-exporting in another language
 * updates the same events.
 */

type EclipseLike = {
  kind: "solar" | "lunar";
  type: "total" | "partial" | "annular" | "penumbral";
  sign: keyof typeof SIGN_NAMES;
  degreeInSign: number;
};

function eclipseSummary(e: EclipseLike, t: TFunction): string {
  return eclipseLabel(
    e.kind,
    e.type,
    `${formatDegreeInSign(e.degreeInSign)} ${t(SIGN_NAMES[e.sign])}`,
    t,
  );
}

function vocEvent(
  w: { fromUtc: string; untilUtc: string; nextSign: keyof typeof SIGN_NAMES },
  t: TFunction,
): IcsEvent {
  return {
    uid: `voc-${icsUtcStamp(w.untilUtc)}`,
    summary: t("Moon void of course (then {sign})", { sign: t(SIGN_NAMES[w.nextSign]) }),
    description: t("The Moon perfects no further major aspect before leaving its sign."),
    start: w.fromUtc,
    end: w.untilUtc,
  };
}

export function moonMonthIcsEvents(month: MoonMonth, t: TFunction = makeT("en")): IcsEvent[] {
  const events: IcsEvent[] = [];
  // VoC windows and eclipses are listed on every local day they touch —
  // dedupe before emitting one event per window/peak.
  const vocSeen = new Set<string>();
  const eclipseSeen = new Set<string>();

  for (const day of month.days) {
    if (day.quarter) {
      events.push({
        uid: `quarter-${icsUtcStamp(day.quarter.utc)}`,
        summary: t(day.quarter.name),
        start: day.quarter.utc,
      });
    }
    for (const i of day.ingresses) {
      events.push({
        uid: `moon-ingress-${icsUtcStamp(i.utc)}`,
        summary: t("Moon enters {sign}", { sign: t(SIGN_NAMES[i.sign]) }),
        start: i.utc,
      });
    }
    for (const w of day.voc) {
      if (vocSeen.has(w.untilUtc)) continue;
      vocSeen.add(w.untilUtc);
      events.push(vocEvent(w, t));
    }
    for (const e of day.eclipses) {
      if (eclipseSeen.has(e.peakUtc)) continue;
      eclipseSeen.add(e.peakUtc);
      events.push({
        uid: `eclipse-${icsUtcStamp(e.peakUtc)}`,
        summary: eclipseSummary(e, t),
        start: e.peakUtc,
      });
    }
  }
  return events;
}

/**
 * One day's almanac as events. Moon events (quarter, ingress, VoC, eclipse)
 * reuse the exact uid shapes of moonMonthIcsEvents so a day export and a
 * month export dedupe against each other on re-import.
 */
export function almanacDayIcsEvents(day: AlmanacDay, t: TFunction = makeT("en")): IcsEvent[] {
  const events: IcsEvent[] = [];
  const cell = day.moon;
  if (cell.quarter) {
    events.push({
      uid: `quarter-${icsUtcStamp(cell.quarter.utc)}`,
      summary: t(cell.quarter.name),
      start: cell.quarter.utc,
    });
  }
  for (const i of cell.ingresses) {
    events.push({
      uid: `moon-ingress-${icsUtcStamp(i.utc)}`,
      summary: t("Moon enters {sign}", { sign: t(SIGN_NAMES[i.sign]) }),
      start: i.utc,
    });
  }
  for (const w of cell.voc) events.push(vocEvent(w, t));
  for (const e of cell.eclipses) {
    events.push({
      uid: `eclipse-${icsUtcStamp(e.peakUtc)}`,
      summary: eclipseSummary(e, t),
      start: e.peakUtc,
    });
  }
  for (const h of day.mundane) {
    const angle = MAJOR_ANGLE_NAMES[h.angle];
    events.push({
      uid: `mundane-${h.a}-${h.b}-${icsUtcStamp(h.utc)}`,
      // "Venus trine Jupiter": the angle words carry their own preposition
      // in translation ("בטריגון עם"), so the three parts simply join.
      summary: `${t(PLANET_NAMES[h.a])} ${angle ? t(angle) : `${h.angle}°`} ${t(PLANET_NAMES[h.b])}`,
      start: h.utc,
    });
  }
  for (const i of day.ingresses) {
    events.push({
      uid: `ingress-${i.planet}-${icsUtcStamp(i.utc)}`,
      summary: t("{planet} enters {sign}", {
        planet: t(PLANET_NAMES[i.planet]),
        sign: t(SIGN_NAMES[i.sign]),
      }),
      start: i.utc,
    });
  }
  for (const s of day.stations) {
    const planet = t(PLANET_NAMES[s.planet]);
    events.push({
      uid: `station-${s.planet}-${icsUtcStamp(s.utc)}`,
      summary:
        s.direction === "retrograde"
          ? t("{planet} stations retrograde", { planet })
          : t("{planet} stations direct", { planet }),
      start: s.utc,
    });
  }
  return events;
}

/**
 * One event per good or mixed window; "avoid" windows stay out of the
 * calendar — the export is for scheduling, not for warnings. `intentLabel`
 * is shown as given (pass it translated); `intentKey` (the intent's own
 * identifier) keeps the uid the same in every language.
 */
export function electionalDayIcsEvents(
  day: ElectionalDay,
  intentLabel: string | null,
  t: TFunction = makeT("en"),
  intentKey: string | null = intentLabel
    ? (intentLabel.toLowerCase().split(/[^a-z]+/)[0] ?? null)
    : null,
): IcsEvent[] {
  const events: IcsEvent[] = [];
  for (const w of day.windows) {
    if (w.verdict === "avoid") continue;
    const hour =
      w.hourRuler === null
        ? ""
        : ` — ${t("{planet} hour", { planet: t(CLASSICAL_PLANET_LABELS[w.hourRuler]) })}`;
    const window = w.verdict === "good" ? t("Good window") : t("Mixed window");
    const summary = `${intentLabel ? `${intentLabel}: ` : ""}${window}${hour}`;
    const factorLines = w.factors.map(
      (f) =>
        `${f.label}${f.score !== 0 ? ` (${f.score > 0 ? "+" : ""}${f.score})` : ""}`,
    );
    events.push({
      uid: `electional-${intentKey || "any"}-${icsUtcStamp(w.startUtc)}`,
      summary,
      description: [...factorLines, t("Score {score}", { score: w.score })].join("\n"),
      start: w.startUtc,
      end: w.endUtc,
    });
  }
  return events;
}

/**
 * Jewish-calendar events: holidays, fasts, Rosh Chodesh, the parasha and
 * special Shabbatot as all-day events on their civil date; candle-lighting,
 * havdalah and a fast's start and end as instants (they carry a time only
 * when a home location is set; without one, Chanukah's nightly lights still
 * come through as all-day events). The omer and the molad stay out, as on
 * the calendar grid. UIDs are built from the date and the English title, so
 * a month export and a day export dedupe on re-import whatever the
 * language. In Hebrew the Hebrew title leads and the English one moves to
 * the description; in English it is the other way round.
 */
export function jewishIcsEvents(events: JewishEvent[], t: TFunction = makeT("en")): IcsEvent[] {
  const out: IcsEvent[] = [];
  for (const e of events) {
    if (e.kind === "omer" || e.kind === "molad") continue;
    const slug = e.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const uid = `jewish-${e.date}-${slug}`;
    const hebrewFirst = t.lang === "he" && Boolean(e.titleHe);
    const summary = hebrewFirst ? e.titleHe : e.title;
    if (e.time !== null) {
      out.push({ uid, summary, start: e.time });
    } else {
      out.push({ uid, summary, description: hebrewFirst ? e.title : e.titleHe, date: e.date });
    }
  }
  return out;
}
