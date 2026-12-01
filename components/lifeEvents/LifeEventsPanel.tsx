"use client";

import { canReachApi } from "@/lib/connectivity";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { LifeEventView } from "@/lib/lifeEvents";
import type { AstroView } from "@/lib/view-types";
import {
  LIFE_EVENT_CATEGORIES,
  LIFE_EVENT_CATEGORY_LABELS,
  LIFE_EVENT_PRECISIONS,
  MAX_LIFE_EVENT_NOTES,
  MAX_LIFE_EVENT_TITLE,
  formatEventDate,
  type LifeEventCategory,
  type LifeEventPrecision,
} from "@/lib/lifeEventMeta";
import {
  MAX_EVENT_DATE,
  MAX_EVENT_YEAR,
  MIN_EVENT_DATE,
  MIN_EVENT_YEAR,
  dateFromInputs,
  inputsFromEvent,
  type EventDateInputs,
} from "./eventDateInput";
import EmptyState from "@/components/EmptyState";
import { localNoonIso, todayLocalDate } from "@/components/atDate";
import { downloadIcs } from "@/components/downloadIcs";
import { buildIcs } from "@/lib/ics";
import type { EventHebrewInfo } from "@/lib/hebrewAnniversaries";
import EventSky from "./EventSky";
import LifeArc, { type LifeArcPeriods } from "./LifeArc";
import Markdown from "@/components/Markdown";
import { useUiLanguage } from "@/components/useUiLanguage";
import { textDirection } from "@/lib/languageSettings";
import DiscardReadingButton from "@/components/profile/DiscardReadingButton";
import { announceUndo, restoreFromTrash } from "@/components/undo/undoBus";
import { useStreamedGeneration } from "@/components/useStreamedGeneration";
import { useDraft } from "@/components/useDraft";
import {
  EMPTY_LIFE_EVENT_DRAFT,
  draftKey,
  isLifeEventDraftEmpty,
  parseLifeEventDraft,
} from "@/lib/drafts";
import styles from "./lifeEvents.module.css";
import { useRefreshView } from "@/components/view/useView";
import { useT } from "@/components/i18n/useT";
import { formatCivilDate, formatDate } from "@/lib/i18n/format";
import type { TFunction } from "@/lib/i18n/translate";

/** Serialized over JSON: Date fields arrive as strings. */
type EventJson = Omit<LifeEventView, "createdAt" | "updatedAt"> & {
  createdAt: string;
  updatedAt: string;
};

type EventsState =
  | { kind: "loading" }
  | { kind: "data"; events: EventJson[] }
  | { kind: "offline" }
  | { kind: "error" };

function precisionLabel(t: TFunction, p: LifeEventPrecision): string {
  if (p === "day") return t("Exact date");
  if (p === "month") return t("Month & year");
  return t("Year only");
}

const EMPTY_INPUTS: EventDateInputs = { day: "", month: "", year: "" };

/** The precision-appropriate native date input (no picker library). */
function DateInput({
  precision,
  inputs,
  onChange,
}: {
  precision: LifeEventPrecision;
  inputs: EventDateInputs;
  onChange: (v: EventDateInputs) => void;
}) {
  const t = useT();
  if (precision === "day") {
    return (
      <input
        type="date"
        value={inputs.day}
        min={MIN_EVENT_DATE}
        max={MAX_EVENT_DATE}
        aria-label={t("Event date")}
        onChange={(e) => onChange({ ...inputs, day: e.target.value })}
      />
    );
  }
  if (precision === "month") {
    return (
      <input
        type="month"
        value={inputs.month}
        min="1700-01"
        max="2199-12"
        aria-label={t("Event month")}
        onChange={(e) => onChange({ ...inputs, month: e.target.value })}
      />
    );
  }
  return (
    <input
      type="number"
      className={styles.yearInput}
      value={inputs.year}
      min={MIN_EVENT_YEAR}
      max={MAX_EVENT_YEAR}
      inputMode="numeric"
      placeholder={t("Year")}
      aria-label={t("Event year")}
      onChange={(e) => onChange({ ...inputs, year: e.target.value })}
    />
  );
}

/**
 * The Life events tab: major dated milestones (with only the precision the
 * user actually remembers) plus the Life Story reading — the one AI reading
 * that deliberately combines the events with the full birth data, chart and
 * numerology. Events are the mutable per-profile store (the Journal
 * stance); the stored story is discardable and regenerable to fold in new
 * events.
 */
export default function LifeEventsPanel({
  profileId,
  version,
  lifeStoryReading,
  llmEnabled,
  birthUtc,
  birthDate,
  arcPeriods = null,
}: {
  profileId: number;
  version: number;
  lifeStoryReading: AstroView["lifeStoryReading"];
  llmEnabled: boolean;
  /** Birth instant — the left edge of the life arc. */
  birthUtc: string;
  /** Civil birth date "YYYY-MM-DD" — the numerology rows' input. */
  birthDate: string;
  /** Releasing + firdaria bands; null on a solar chart. */
  arcPeriods?: LifeArcPeriods | null;
}) {
  const t = useT();
  const refreshView = useRefreshView();
  const [events, setEvents] = useState<EventsState>({ kind: "loading" });
  // The add form's draft, kept per profile across tab switches and reloads;
  // editing state lives per-row in EventRow.
  const [composer, setComposer] = useDraft(
    draftKey("life-event", profileId),
    EMPTY_LIFE_EVENT_DRAFT,
    parseLifeEventDraft,
    isLifeEventDraftEmpty,
  );
  const { title, precision, date: dateInputs, category, notes } = composer;
  const setTitle = (title: string) => setComposer((c) => ({ ...c, title }));
  const setPrecision = (precision: LifeEventPrecision) =>
    setComposer((c) => ({ ...c, precision }));
  const setDateInputs = (date: EventDateInputs) => setComposer((c) => ({ ...c, date }));
  const setCategory = (category: LifeEventCategory) =>
    setComposer((c) => ({ ...c, category }));
  const setNotes = (notes: string) => setComposer((c) => ({ ...c, notes }));
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [genError, setGenError] = useState<string | null>(null);
  const { busy, streamText, generate: streamGenerate, reset } =
    useStreamedGeneration();
  const uiLang = useUiLanguage();

  // Hebrew dates and anniversaries for the day-dated events — computed in
  // the browser by dynamic import (hebcal stays out of the first bundle).
  const [hebrew, setHebrew] = useState<{
    info: Map<number, EventHebrewInfo>;
    mod: typeof import("@/lib/hebrewAnniversaries");
  } | null>(null);
  const eventList = events.kind === "data" ? events.events : null;
  useEffect(() => {
    if (eventList === null) return;
    let cancelled = false;
    void import("@/lib/hebrewAnniversaries").then((mod) => {
      if (cancelled) return;
      const today = todayLocalDate();
      const info = new Map<number, EventHebrewInfo>();
      for (const e of eventList) {
        const i = mod.eventHebrewInfo(e, today);
        if (i) info.set(e.id, i);
      }
      setHebrew({ info, mod });
    });
    return () => {
      cancelled = true;
    };
  }, [eventList]);

  const loadEvents = useCallback(async () => {
    if (!canReachApi()) {
      setEvents({ kind: "offline" });
      return;
    }
    setEvents({ kind: "loading" });
    let res: Response;
    try {
      res = await fetch(`/api/profiles/${profileId}/life-events`);
    } catch {
      setEvents({ kind: "offline" });
      return;
    }
    if (!res.ok) {
      setEvents({ kind: "error" });
      return;
    }
    const body = (await res.json()) as { events: EventJson[] };
    setEvents({ kind: "data", events: body.events });
  }, [profileId]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  // Auto-retry once connectivity returns (the house pattern).
  useEffect(() => {
    const onOnline = () => {
      setEvents((s) => {
        if (s.kind === "offline") void loadEvents();
        return s;
      });
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [loadEvents]);

  // Once the stored reading arrives (post-refresh), drop the live preview so
  // a later discard doesn't resurrect stale text.
  useEffect(() => {
    if (lifeStoryReading) reset();
  }, [lifeStoryReading, reset]);

  const eventDate = dateFromInputs(precision, dateInputs);
  const canAdd = !saving && title.trim() !== "" && eventDate !== null;

  async function addEvent() {
    if (!canAdd || eventDate === null) return;
    setSaving(true);
    setFormError(null);
    try {
      const note = notes.trim();
      const res = await fetch(`/api/profiles/${profileId}/life-events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          eventDate,
          precision,
          category,
          // Local noon of the event's day, so the pinned sky is the one the
          // user's own calendar means (the journal's `at` contract).
          at: localNoonIso(eventDate),
          ...(note !== "" ? { notesMd: note } : {}),
        }),
      });
      if (res.status === 409) {
        setFormError(
          t("This profile has reached the life-event limit — delete an old event first."),
        );
        return;
      }
      if (res.ok) {
        // Precision and category stay put for the next event.
        setComposer((c) => ({ ...c, title: "", date: EMPTY_INPUTS, notes: "" }));
        await loadEvents();
      } else {
        setFormError(t("Could not save the event."));
      }
    } catch {
      // Leave the draft intact; the list keeps its current state.
    } finally {
      setSaving(false);
    }
  }

  const eventCount = events.kind === "data" ? events.events.length : null;

  // Events edited or added after the story was generated ⇒ suggest a
  // regenerate. Misses pure deletions (nothing newer remains) — acceptable.
  const stale = useMemo(() => {
    if (!lifeStoryReading || events.kind !== "data") return false;
    const generatedAt = new Date(lifeStoryReading.createdAt).getTime();
    return events.events.some(
      (e) => new Date(e.updatedAt).getTime() > generatedAt,
    );
  }, [lifeStoryReading, events]);

  async function generate() {
    setGenError(null);
    const result = await streamGenerate(
      `/api/profiles/${profileId}/life-story?stream=1`,
      { version },
    );
    if (
      result.ok ||
      result.status === 409 ||
      result.errorCode === "already_generated"
    ) {
      // 409 ⇒ generated concurrently or hook toggled — refresh shows reality.
      refreshView();
      return;
    }
    reset();
    setGenError(
      result.status === 502 || result.errorCode === "llm_unavailable"
        ? t(
            "The language model isn't reachable right now. Your events are saved — try again once it's running.",
          )
        : result.status
          ? t("Could not generate the Life Story (HTTP {status}).", { status: result.status })
          : t("Could not generate the Life Story."),
    );
  }

  return (
    <div className={styles.panel}>
      <section aria-label={t("Major life events")}>
        <h3 className={styles.sectionTitle}>{t("Major life events")}</h3>
        <p className={styles.muted}>
          {t(
            "Record the big milestones — marriages, births, moves, career turns. The Life Story reading below weaves them together with your chart and numerology.",
          )}
        </p>

        <div className={styles.addForm}>
          <input
            type="text"
            dir="auto"
            className={styles.titleInput}
            value={title}
            maxLength={MAX_LIFE_EVENT_TITLE}
            placeholder={t("What happened? (e.g. Moved abroad)")}
            aria-label={t("Event title")}
            onChange={(e) => setTitle(e.target.value)}
          />
          <div className={styles.formRow}>
            <select
              value={precision}
              aria-label={t("Date precision")}
              onChange={(e) =>
                setPrecision(e.target.value as LifeEventPrecision)
              }
            >
              {LIFE_EVENT_PRECISIONS.map((p) => (
                <option key={p} value={p}>
                  {precisionLabel(t, p)}
                </option>
              ))}
            </select>
            <DateInput
              precision={precision}
              inputs={dateInputs}
              onChange={setDateInputs}
            />
            <select
              value={category}
              aria-label={t("Category")}
              onChange={(e) =>
                setCategory(e.target.value as LifeEventCategory)
              }
            >
              {LIFE_EVENT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {t(LIFE_EVENT_CATEGORY_LABELS[c])}
                </option>
              ))}
            </select>
          </div>
          <textarea
            dir="auto"
            rows={2}
            maxLength={MAX_LIFE_EVENT_NOTES}
            value={notes}
            placeholder={t("Notes (optional) — what it meant, how it felt…")}
            aria-label={t("Event notes")}
            onChange={(e) => setNotes(e.target.value)}
          />
          <button onClick={() => void addEvent()} disabled={!canAdd}>
            {saving ? t("Saving…") : t("Add event")}
          </button>
          {formError && <p className={styles.error}>{formError}</p>}
        </div>

        {events.kind === "loading" && (
          <p className={styles.muted}>{t("Loading events…")}</p>
        )}
        {events.kind === "offline" && (
          <div className={styles.notice} role="status">
            <p>{t("Life events need a connection to load.")}</p>
            <button onClick={() => void loadEvents()}>{t("Retry")}</button>
          </div>
        )}
        {events.kind === "error" && (
          <div className={styles.notice} role="status">
            <p>{t("Could not load life events.")}</p>
            <button onClick={() => void loadEvents()}>{t("Retry")}</button>
          </div>
        )}
        {events.kind === "data" &&
          (events.events.length === 0 ? (
            <EmptyState
              title={t("No life events yet")}
              hint={t(
                "Add the moments that shaped your story — then generate the Life Story reading below.",
              )}
            />
          ) : (
            <>
              <LifeArc
                birthUtc={birthUtc}
                birthDate={birthDate}
                events={events.events.map((e) => ({
                  id: e.id,
                  title: e.title,
                  eventDate: e.eventDate,
                  precision: e.precision,
                  category: e.category,
                }))}
                periods={arcPeriods}
              />
              <p className={styles.muted}>
                <Link href={`/profile/birth-time?id=${profileId}`}>
                  {t("Test the birth time against these events →")}
                </Link>
              </p>
              <ul className={styles.entryList}>
                {events.events.map((e) => (
                  <EventRow
                    key={e.id}
                    profileId={profileId}
                    birthDate={birthDate}
                    event={e}
                    hebrew={hebrew?.info.get(e.id) ?? null}
                    onChanged={loadEvents}
                  />
                ))}
              </ul>
              {hebrew !== null && hebrew.info.size > 0 && (
                <p className={styles.muted}>
                  {t(
                    "Hebrew dates assume the event happened in daylight — after sunset it belongs to the next Hebrew day.",
                  )}{" "}
                  <button
                    className={styles.linkButton}
                    onClick={() =>
                      downloadIcs(
                        buildIcs(
                          hebrew.mod.anniversaryIcsEvents(events.events, todayLocalDate()),
                          { calName: t("AstralSync — Hebrew anniversaries") },
                        ),
                        "astralsync-hebrew-anniversaries",
                      )
                    }
                  >
                    {t("Export the next ten years of Hebrew anniversaries (.ics)")}
                  </button>
                </p>
              )}
            </>
          ))}
      </section>

      <section aria-label={t("Life Story reading")}>
        <h3 className={styles.sectionTitle}>{t("Life Story")}</h3>
        {lifeStoryReading ? (
          <>
            <p className={styles.readingSource}>
              {t("Generated by {model} on {date} — stored with this chart version.", {
                model: lifeStoryReading.modelName ?? t("a local model"),
                date: formatDate(t.lang, lifeStoryReading.createdAt),
              })}
            </p>
            {stale && (
              <p className={styles.staleNote}>
                {t(
                  "Events have changed since this story was generated — discard it and generate again to include them.",
                )}
              </p>
            )}
            <div className={styles.readingBody} {...textDirection(lifeStoryReading.lang)}>
              <Markdown md={lifeStoryReading.bodyMd} />
            </div>
            <div className={styles.actionRow}>
              <DiscardReadingButton
                endpoint={`/api/profiles/${profileId}/life-story?version=${version}`}
              />
            </div>
          </>
        ) : (
          <>
            {streamText !== null && (
              <div aria-label={t("Life Story (generating)")}>
                <p className={styles.readingSource}>
                  {busy ? t("Generating…") : t("Finishing up…")}
                </p>
                <div
                  className={styles.readingBody}
                  aria-live="polite"
                  {...textDirection(uiLang)}
                >
                  <Markdown md={streamText} />
                </div>
              </div>
            )}
            {llmEnabled ? (
              <div className={styles.addForm}>
                <div className={styles.actionRow}>
                  <button
                    onClick={() => void generate()}
                    disabled={
                      busy || events.kind !== "data" || eventCount === 0
                    }
                  >
                    {busy ? t("Generating…") : t("Generate Life Story")}
                  </button>
                  {eventCount === 0 && (
                    <span className={styles.muted}>
                      {t("Record at least one life event first.")}
                    </span>
                  )}
                </div>
                <p className={styles.muted}>
                  {t(
                    "Like every personal reading, this shares your exact birth date, time and place with the language model — together with the events above. Discard and regenerate any time to fold in new events.",
                  )}
                </p>
                {genError && <p className={styles.error}>{genError}</p>}
              </div>
            ) : (
              <p className={styles.muted}>
                {t(
                  "The Life Story reading needs an AI provider (Settings → AI interpretations) — your events are stored either way.",
                )}
              </p>
            )}
          </>
        )}
      </section>
    </div>
  );
}

function EventRow({
  profileId,
  birthDate,
  event,
  hebrew,
  onChanged,
}: {
  profileId: number;
  birthDate: string;
  event: EventJson;
  /** The event's Hebrew date and next anniversary (day-dated only). */
  hebrew: EventHebrewInfo | null;
  onChanged: () => Promise<void>;
}) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  // Fetched on expand, never up front: a profile can hold 200 events, and
  // each open costs two live computations.
  const [skyOpen, setSkyOpen] = useState(false);
  const [title, setTitle] = useState(event.title);
  const [precision, setPrecision] = useState<LifeEventPrecision>(
    event.precision,
  );
  const [inputs, setInputs] = useState<EventDateInputs>(() =>
    inputsFromEvent(event.eventDate, event.precision),
  );
  const [category, setCategory] = useState<LifeEventCategory>(event.category);
  const [notes, setNotes] = useState(event.notesMd ?? "");
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const eventDate = dateFromInputs(precision, inputs);
  const canSave = !busy && title.trim() !== "" && eventDate !== null;

  async function save() {
    if (!canSave || eventDate === null) return;
    setBusy(true);
    try {
      const note = notes.trim();
      const res = await fetch(
        `/api/profiles/${profileId}/life-events/${event.id}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          // The edit form is the source of truth — send everything; null
          // clears the notes.
          body: JSON.stringify({
            title: title.trim(),
            eventDate,
            precision,
            category,
            notesMd: note === "" ? null : note,
            at: localNoonIso(eventDate),
          }),
        },
      );
      if (res.ok) {
        setEditing(false);
        await onChanged();
      }
    } catch {
      // Keep the editor open with the unsaved values.
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/profiles/${profileId}/life-events/${event.id}`,
        { method: "DELETE" },
      );
      if (res.ok) {
        announceUndo({
          message: t("“{title}” moved to the Trash.", { title: event.title }),
          restore: () => restoreFromTrash("event", event.id),
          onRestored: () => void onChanged(),
        });
        await onChanged();
      }
    } catch {
      setConfirmingDelete(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className={styles.entry}>
      <div className={styles.entryHeader}>
        <span className={styles.entryTitle}>
          <strong dir="auto">{event.title}</strong>{" "}
          <span className={styles.entryDate}>
            {formatEventDate(event.eventDate, event.precision, t.lang)}
          </span>
          {hebrew && (
            <span className={styles.hebrewDate}>
              <span lang="he" dir="rtl">
                {hebrew.hebrewDate}
              </span>
              {hebrew.next && (
                <>
                  {" · "}
                  {hebrew.kind === "yahrzeit" ? t("yahrzeit") : t("Hebrew anniversary")}{" "}
                  {formatCivilDate(t.lang, hebrew.next.date, {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}{" "}
                  {t("(from the evening before)")}
                </>
              )}
            </span>
          )}
        </span>
        <span className={styles.entryActions}>
          {!editing && (
            <button
              className={styles.skyToggle}
              aria-expanded={skyOpen}
              onClick={() => setSkyOpen((v) => !v)}
            >
              {skyOpen ? t("Hide the sky") : t("The sky then")}
            </button>
          )}
          {!editing && (
            <button
              onClick={() => {
                setTitle(event.title);
                setPrecision(event.precision);
                setInputs(inputsFromEvent(event.eventDate, event.precision));
                setCategory(event.category);
                setNotes(event.notesMd ?? "");
                setEditing(true);
                setConfirmingDelete(false);
              }}
            >
              {t("Edit")}
            </button>
          )}
          {confirmingDelete ? (
            <>
              <button
                className={styles.danger}
                onClick={() => void remove()}
                disabled={busy}
              >
                {busy ? t("Deleting…") : t("Confirm delete")}
              </button>
              <button onClick={() => setConfirmingDelete(false)}>
                {t("Cancel")}
              </button>
            </>
          ) : (
            <button onClick={() => setConfirmingDelete(true)}>{t("Delete")}</button>
          )}
        </span>
      </div>
      {editing ? (
        <div className={styles.addForm}>
          <input
            type="text"
            dir="auto"
            className={styles.titleInput}
            value={title}
            maxLength={MAX_LIFE_EVENT_TITLE}
            aria-label={t("Edit title")}
            onChange={(e) => setTitle(e.target.value)}
          />
          <div className={styles.formRow}>
            <select
              value={precision}
              aria-label={t("Date precision")}
              onChange={(e) =>
                setPrecision(e.target.value as LifeEventPrecision)
              }
            >
              {LIFE_EVENT_PRECISIONS.map((p) => (
                <option key={p} value={p}>
                  {precisionLabel(t, p)}
                </option>
              ))}
            </select>
            <DateInput
              precision={precision}
              inputs={inputs}
              onChange={setInputs}
            />
            <select
              value={category}
              aria-label={t("Category")}
              onChange={(e) =>
                setCategory(e.target.value as LifeEventCategory)
              }
            >
              {LIFE_EVENT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {t(LIFE_EVENT_CATEGORY_LABELS[c])}
                </option>
              ))}
            </select>
          </div>
          <textarea
            dir="auto"
            rows={2}
            maxLength={MAX_LIFE_EVENT_NOTES}
            value={notes}
            placeholder={t("Notes (optional)")}
            aria-label={t("Edit notes")}
            onChange={(e) => setNotes(e.target.value)}
          />
          <span className={styles.entryActions}>
            <button onClick={() => void save()} disabled={!canSave}>
              {busy ? t("Saving…") : t("Save")}
            </button>
            <button onClick={() => setEditing(false)}>{t("Cancel")}</button>
          </span>
        </div>
      ) : (
        <>
          <span className={styles.chip}>
            {t(LIFE_EVENT_CATEGORY_LABELS[event.category])}
          </span>
          {event.notesMd && (
            <div className={styles.entryBody} dir="auto">
              <Markdown md={event.notesMd} />
            </div>
          )}
          {skyOpen && (
            <EventSky
              profileId={profileId}
              birthDate={birthDate}
              eventDate={event.eventDate}
              precision={event.precision}
            />
          )}
        </>
      )}
    </li>
  );
}
