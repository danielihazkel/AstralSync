"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import Markdown from "@/components/Markdown";
import { PLANET_GLYPH_CHARS } from "@/components/chart/glyphs";
import { ASPECT_NAMES, PLANET_NAMES } from "@/components/format";
import { useT } from "@/components/i18n/useT";
import { MOOD_LABELS } from "@/components/journal/moodLabels";
import { useStreamedGeneration } from "@/components/useStreamedGeneration";
import { useRefreshView } from "@/components/view/useView";
import {
  autoBriefDue,
  loadAutoBrief,
  loadLastAttempt,
  saveAutoBrief,
  saveLastAttempt,
} from "@/lib/dayBrief";
import { hasAcknowledgedLlm } from "@/lib/llmDisclosure";
import { apiError } from "@/lib/connectivity";
import { JOURNAL_MOODS, type JournalMood } from "@/lib/journalMeta";
import type { MyDay as MyDayData, MyDayNumber } from "@/lib/personalDay";
import { profileHref } from "@/lib/routes";
import styles from "./today.module.css";

/** How much of today's note the card shows before pointing at the journal. */
const NOTE_EXCERPT = 280;

function numberLabel(n: MyDayNumber): string {
  return String(n.value);
}

/**
 * "Your day": the first thing on the first screen — what today is doing to
 * the chart marked "this is me". The transits touching it, each opening to
 * the library's text; the personal day, month and year; the AI forecast for
 * the day if there is one; and today's journal note, or a field to write
 * one without leaving the page. Every part links to the tab that has the
 * whole story.
 */
export default function MyDay({ day }: { day: MyDayData }) {
  const t = useT();
  const tab = (slug: string) => profileHref(day.profileId, { tab: slug });
  const more = day.transitCount - day.transits.length;

  return (
    <section className={styles.myDay} aria-label={t("Your day")}>
      <h2 className={styles.myDayTitle}>
        {t("Your day")}{" "}
        <Link href={profileHref(day.profileId)} className={styles.myDayWho}>
          {day.displayName}
        </Link>
      </h2>

      <p className={styles.numbers}>
        <Link href={tab("numerology")} className={styles.number}>
          <span className={styles.numberValue}>{numberLabel(day.numerology.day)}</span>
          {t("Personal day")}
        </Link>
        <Link href={tab("numerology")} className={styles.number}>
          <span className={styles.numberValue}>{numberLabel(day.numerology.month)}</span>
          {t("Personal month")}
        </Link>
        <Link href={tab("numerology")} className={styles.number}>
          <span className={styles.numberValue}>{numberLabel(day.numerology.year)}</span>
          {t("Personal year")}
        </Link>
      </p>
      {day.numerology.yearProse && (
        <details className={styles.fold}>
          <summary dir="auto">{day.numerology.yearProse.title}</summary>
          <Markdown md={day.numerology.yearProse.bodyMd} />
        </details>
      )}

      <h3 className={styles.myDayHeading}>{t("Transits to your chart today")}</h3>
      {day.transits.length === 0 ? (
        <p className={styles.muted}>
          {t("No transiting planet is within orb of your chart today.")}
        </p>
      ) : (
        <ul className={styles.myTransits}>
          {day.transits.map((c) => {
            const line = (
              <>
                <span className={styles.glyph} aria-hidden="true">
                  {PLANET_GLYPH_CHARS[c.a]}
                </span>
                {/* The Today strip's own phrasing, so the two read alike. */}
                {t("{planet} {aspect} natal {target}", {
                  planet: t(PLANET_NAMES[c.a]),
                  aspect: t(ASPECT_NAMES[c.type]).toLowerCase(),
                  target: t(PLANET_NAMES[c.b]),
                })}{" "}
                <span className={styles.orb}>({c.orb.toFixed(1)}°)</span>
              </>
            );
            return (
              <li key={`${c.a}-${c.type}-${c.b}`}>
                {c.prose ? (
                  <details className={styles.fold}>
                    <summary>{line}</summary>
                    <Markdown md={c.prose.bodyMd} />
                  </details>
                ) : (
                  <p className={styles.plainLine}>{line}</p>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className={styles.muted}>
        {day.moonUncertain &&
          `${t("Contacts to your Moon are approximate — the birth time is not exact.")} `}
        <Link href={tab("transits")}>
          {more > 0 ? t("All transits ({count} more)", { count: more }) : t("All transits")}
        </Link>
        {day.llmEnabled && (
          <>
            {" · "}
            <Link href={`${tab("reading")}#reading-chat`}>{t("Ask about today")}</Link>
          </>
        )}
      </p>

      <h3 className={styles.myDayHeading}>{t("Forecast")}</h3>
      {day.forecast ? (
        <details className={styles.fold} open>
          <summary>{t("Today’s AI forecast")}</summary>
          <Markdown md={day.forecast.bodyMd} />
        </details>
      ) : day.llmEnabled ? (
        <DayBrief profileId={day.profileId} date={day.date} forecastHref={tab("forecast")} />
      ) : (
        <p className={styles.muted}>
          {t("The computed forecast for the day, week and month is on the Forecast tab.")}{" "}
          <Link href={tab("forecast")}>{t("Open the forecast")}</Link>
        </p>
      )}

      <h3 className={styles.myDayHeading}>{t("Today’s note")}</h3>
      {day.note ? (
        <div className={styles.note}>
          {day.note.mood && (
            <p className={styles.muted}>{t(MOOD_LABELS[day.note.mood])}</p>
          )}
          <Markdown
            md={
              day.note.bodyMd.length > NOTE_EXCERPT
                ? `${day.note.bodyMd.slice(0, NOTE_EXCERPT).trimEnd()}…`
                : day.note.bodyMd
            }
          />
          <p className={styles.muted}>
            <Link href={tab("journal")}>{t("Open the journal")}</Link>
          </p>
        </div>
      ) : (
        <QuickNote profileId={day.profileId} date={day.date} />
      )}
    </section>
  );
}

/**
 * Today's AI brief, when there is none yet: one tap writes it — the same
 * stored day forecast the Forecast tab shows, so it is paid for once — and a
 * switch has it written unasked each day the app is opened (off by default;
 * lib/dayBrief.ts holds the rules).
 */
function DayBrief({
  profileId,
  date,
  forecastHref,
}: {
  profileId: number;
  date: string;
  forecastHref: string;
}) {
  const t = useT();
  const refreshView = useRefreshView();
  const { busy, streamText, generate, reset } = useStreamedGeneration();
  const [error, setError] = useState<string | null>(null);
  const [auto, setAuto] = useState(false);

  const write = useCallback(async () => {
    setError(null);
    const result = await generate(`/api/profiles/${profileId}/forecast?stream=1`, {
      mode: "western",
      kind: "day",
      date,
    });
    if (result.ok || result.status === 409 || result.errorCode === "already_generated") {
      refreshView();
      return;
    }
    reset();
    // A declined disclosure comes back as a plain "didn't happen".
    if (result.status === undefined && result.errorCode === undefined) return;
    setError(
      result.status === 429
        ? t("Too many generations in a short time — try again in a little while.")
        : t("Could not write today’s brief — the language model isn’t reachable right now."),
    );
  }, [date, generate, profileId, refreshView, reset, t]);

  // The switch loads after mount (localStorage); an unasked write happens at
  // most once per date and only with the disclosure already accepted.
  useEffect(() => {
    const enabled = loadAutoBrief();
    setAuto(enabled);
    if (
      autoBriefDue({
        enabled,
        disclosed: hasAcknowledgedLlm(),
        lastAttempt: loadLastAttempt(),
        date,
      })
    ) {
      saveLastAttempt(date);
      void write();
    }
    // Once per mount of a given date: `write` is stable across renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  if (busy || streamText !== null) {
    return (
      <div className={styles.fold} aria-live="polite">
        <p className={styles.muted}>{t("Writing today’s brief…")}</p>
        {streamText && <Markdown md={streamText} />}
      </div>
    );
  }

  return (
    <div>
      <p className={styles.briefRow}>
        <button type="button" className={styles.quickNoteSave} onClick={() => void write()}>
          {t("Write today’s brief")}
        </button>
        <Link href={forecastHref}>{t("Open the forecast")}</Link>
      </p>
      <label className={styles.briefAuto}>
        <input
          type="checkbox"
          checked={auto}
          onChange={(e) => {
            setAuto(e.target.checked);
            saveAutoBrief(e.target.checked);
          }}
        />{" "}
        {t("Write it automatically when I open the app each day")}
      </label>
      {error && (
        <p className={styles.muted} role="status">
          {error}
        </p>
      )}
    </div>
  );
}

/** A journal note for today in one field and one tap. The journal route
 *  pins the day's sky to it exactly as the Journal tab's own form does. */
function QuickNote({ profileId, date }: { profileId: number; date: string }) {
  const t = useT();
  const refreshView = useRefreshView();
  const [text, setText] = useState("");
  const [mood, setMood] = useState<JournalMood | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The "New note" shortcut on the app icon opens `/?note=1`: go straight
  // to the field.
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("note")) return;
    field.current?.scrollIntoView({ block: "center" });
    field.current?.focus();
  }, []);

  async function save() {
    const bodyMd = text.trim();
    if (bodyMd === "" || saving) return;
    setSaving(true);
    setError(null);
    const res = await fetch(`/api/profiles/${profileId}/journal`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entryDate: date, bodyMd, ...(mood ? { mood } : {}) }),
    }).catch(() => null);
    setSaving(false);
    if (!res?.ok) {
      setError(apiError(t, "save"));
      return;
    }
    setText("");
    setMood(null);
    refreshView();
  }

  return (
    <div className={styles.quickNote}>
      <textarea
        ref={field}
        className={styles.quickNoteField}
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        dir="auto"
        placeholder={t("How is today going?")}
        aria-label={t("Today’s note")}
      />
      <div className={styles.quickNoteRow}>
        <span className={styles.moods} role="group" aria-label={t("Mood")}>
          {JOURNAL_MOODS.map((m) => (
            <button
              key={m}
              type="button"
              className={styles.mood}
              aria-pressed={mood === m}
              onClick={() => setMood(mood === m ? null : m)}
            >
              {t(MOOD_LABELS[m])}
            </button>
          ))}
        </span>
        <button
          type="button"
          className={styles.quickNoteSave}
          onClick={() => void save()}
          disabled={saving || text.trim() === ""}
        >
          {saving ? t("Saving…") : t("Save note")}
        </button>
      </div>
      {error && (
        <p className={styles.muted} role="status">
          {error}
        </p>
      )}
    </div>
  );
}

/** Shown in place of "Your day" while no chart is marked as the user's
 *  own: one tap on a name marks it. */
export function PickMyChart({
  profiles,
}: {
  profiles: ReadonlyArray<{ id: number; displayName: string }>;
}) {
  const t = useT();
  const refreshView = useRefreshView();
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shown = profiles.slice(0, 6);

  async function pick(id: number) {
    setBusyId(id);
    setError(null);
    const res = await fetch(`/api/profiles/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPrimary: true }),
    }).catch(() => null);
    setBusyId(null);
    if (!res?.ok) {
      setError(apiError(t, "update"));
      return;
    }
    refreshView();
  }

  return (
    <section className={styles.myDay} aria-label={t("Your day")}>
      <h2 className={styles.myDayTitle}>{t("Your day")}</h2>
      <p className={styles.muted}>
        {t(
          "Mark one chart as yours and this screen opens on your own day: the transits to your chart, your personal numbers, and a note for today.",
        )}
      </p>
      <p className={styles.pickRow}>
        {shown.map((p) => (
          <button
            key={p.id}
            type="button"
            className={styles.mood}
            onClick={() => void pick(p.id)}
            disabled={busyId !== null}
          >
            {busyId === p.id ? t("Saving…") : p.displayName}
          </button>
        ))}
        {profiles.length > shown.length && <Link href="/profiles">{t("All profiles")}</Link>}
      </p>
      {error && (
        <p className={styles.muted} role="status">
          {error}
        </p>
      )}
    </section>
  );
}
