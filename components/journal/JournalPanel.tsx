"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { JournalEntryView } from "@/lib/journal";
import type { TransitData } from "@/lib/transits";
import type { WheelChart } from "@/lib/view-types";
import type { AspectType, Planet } from "@astralsync/astro-core";
import {
  ASPECT_NAMES,
  PLANET_NAMES,
  formatBirthDate,
} from "@/components/format";
import { PLANET_GLYPH_CHARS } from "@/components/chart/glyphs";
import {
  JOURNAL_MOODS,
  parseTagsInput,
  type JournalMood,
} from "@/lib/journalMeta";
import { MOOD_LABELS } from "./moodLabels";
import { announceUndo, restoreFromTrash } from "@/components/undo/undoBus";
import { useTabList } from "@/components/useTabList";
import { useDraft } from "@/components/useDraft";
import {
  EMPTY_JOURNAL_DRAFT,
  draftKey,
  isJournalDraftEmpty,
  parseJournalDraft,
} from "@/lib/drafts";
import InsightsView from "./InsightsView";
import Markdown from "@/components/Markdown";
import {
  TransitAspectList,
  TransitPositionsTable,
  type TransitProse,
} from "@/components/transits/TransitTables";
import {
  MAX_AT_DATE,
  MIN_AT_DATE,
  clampAtDate,
  momentHref,
  skyHref,
  localNoonIso,
  todayLocalDate,
} from "@/components/atDate";
import { useT } from "@/components/i18n/useT";
import styles from "./journal.module.css";

type SkyPayload = TransitData & { prose?: TransitProse };

/** Serialized over JSON: Date fields arrive as strings. */
type EntryJson = Omit<JournalEntryView, "createdAt" | "updatedAt"> & {
  createdAt: string;
  updatedAt: string;
};

type SkyState =
  | { kind: "loading" }
  | { kind: "data"; data: SkyPayload }
  | { kind: "offline" }
  | { kind: "error" };

type EntriesState =
  | { kind: "loading" }
  | { kind: "data"; entries: EntryJson[] }
  | { kind: "offline" }
  | { kind: "error" };

/**
 * The Journal tab: notes pinned to a civil date, plus "what was hitting your
 * chart" for any date — the same ephemeral transit recompute as the Transits
 * tab, pinned via ?at= to local noon of the picked day (PRD §9: computed on
 * read, never stored). Notes are the one mutable per-profile store.
 */
export default function JournalPanel({
  profileId,
  chart,
  isLatest,
}: {
  profileId: number;
  chart: WheelChart;
  isLatest: boolean;
}) {
  const t = useT();
  const [view, setView] = useState<"notes" | "insights">("notes");
  // `?date=YYYY-MM-DD` deep-links a day (the Transits calendar's "write a
  // note" links); otherwise today.
  const searchParams = useSearchParams();
  const [date, setDate] = useState(() =>
    clampAtDate(searchParams.get("date") ?? "", todayLocalDate()),
  );
  const [sky, setSky] = useState<SkyState>({ kind: "loading" });
  const [entries, setEntries] = useState<EntriesState>({ kind: "loading" });
  // The add form's draft, kept per profile across tab switches and reloads;
  // editing state lives per-row in EntryRow.
  const [composer, setComposer] = useDraft(
    draftKey("journal", profileId),
    EMPTY_JOURNAL_DRAFT,
    parseJournalDraft,
    isJournalDraftEmpty,
  );
  const { body: draft, mood: draftMood, tags: draftTags } = composer;
  const setDraft = (body: string) => setComposer((c) => ({ ...c, body }));
  const setDraftMood = (mood: JournalMood | null) => setComposer((c) => ({ ...c, mood }));
  const setDraftTags = (tags: string) => setComposer((c) => ({ ...c, tags }));
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Client-side filters over the loaded entries.
  const [filterPlanet, setFilterPlanet] = useState<Planet | "">("");
  const [filterAspect, setFilterAspect] = useState<AspectType | "">("");
  const [filterMood, setFilterMood] = useState<JournalMood | "">("");
  const [filterTag, setFilterTag] = useState("");

  const loadSky = useCallback(
    async (day: string) => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setSky({ kind: "offline" });
        return;
      }
      setSky({ kind: "loading" });
      let res: Response;
      try {
        res = await fetch(
          `/api/transits/${profileId}?at=${encodeURIComponent(localNoonIso(day))}`,
        );
      } catch {
        setSky({ kind: "offline" });
        return;
      }
      if (!res.ok) {
        setSky({ kind: "error" });
        return;
      }
      setSky({ kind: "data", data: await res.json() });
    },
    [profileId],
  );

  const loadEntries = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setEntries({ kind: "offline" });
      return;
    }
    setEntries({ kind: "loading" });
    let res: Response;
    try {
      res = await fetch(`/api/profiles/${profileId}/journal`);
    } catch {
      setEntries({ kind: "offline" });
      return;
    }
    if (!res.ok) {
      setEntries({ kind: "error" });
      return;
    }
    const body = (await res.json()) as { entries: EntryJson[] };
    setEntries({ kind: "data", entries: body.entries });
  }, [profileId]);

  useEffect(() => {
    void loadSky(date);
  }, [loadSky, date]);
  useEffect(() => {
    void loadEntries();
  }, [loadEntries]);

  // Auto-retry once connectivity returns (the house pattern).
  useEffect(() => {
    const onOnline = () => {
      setSky((s) => {
        if (s.kind === "offline") void loadSky(date);
        return s;
      });
      setEntries((s) => {
        if (s.kind === "offline") void loadEntries();
        return s;
      });
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [loadSky, loadEntries, date]);

  async function addEntry() {
    const bodyMd = draft.trim();
    if (bodyMd === "" || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const tags = parseTagsInput(draftTags);
      const res = await fetch(`/api/profiles/${profileId}/journal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // `at` pins the stored sky to the same local-noon instant the
        // "Sky on date" section shows.
        body: JSON.stringify({
          entryDate: date,
          bodyMd,
          at: localNoonIso(date),
          ...(draftMood !== null ? { mood: draftMood } : {}),
          ...(tags.length > 0 ? { tags } : {}),
        }),
      });
      if (res.ok) {
        setComposer(EMPTY_JOURNAL_DRAFT);
        await loadEntries();
      } else {
        // A refused save used to look exactly like a button that did
        // nothing; the draft stays put either way.
        setSaveError(t("Could not save the note."));
      }
    } catch {
      // Leave the draft intact; the entries list keeps its current state.
      setSaveError(t("Could not save the note — check your connection."));
    } finally {
      setSaving(false);
    }
  }

  const moonReason =
    chart.uncertainties.find((u) => u.field === "moon_sign")?.reason ??
    t("The natal Moon sign is uncertain.");
  const today = todayLocalDate();

  const { getTabProps, getPanelProps } = useTabList({
    count: 2,
    selected: view === "notes" ? 0 : 1,
    onSelect: (i) => setView(i === 0 ? "notes" : "insights"),
    idBase: "journal-view",
  });
  const viewSwitch = (
    <div
      className={styles.viewSwitch}
      role="tablist"
      aria-label={t("Journal view")}
    >
      <button {...getTabProps(0)}>{t("Notes")}</button>
      <button {...getTabProps(1)}>{t("Insights")}</button>
    </div>
  );

  if (view === "insights") {
    return (
      <div className={styles.panel}>
        {viewSwitch}
        <div {...getPanelProps(1)}>
          {entries.kind === "loading" && (
            <p className={styles.muted}>{t("Loading notes…")}</p>
          )}
          {(entries.kind === "offline" || entries.kind === "error") && (
            <div className={styles.notice} role="status">
              <p>{t("Insights needs the notes list, which could not load.")}</p>
              <button onClick={() => void loadEntries()}>{t("Retry")}</button>
            </div>
          )}
          {entries.kind === "data" && (
            <InsightsView entries={entries.entries} chart={chart} />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.panel}>
      {viewSwitch}
      <div {...getPanelProps(0)} className={styles.panel}>
      <div className={styles.dateRow}>
        <label htmlFor="journal-date">{t("Date")}</label>
        <input
          id="journal-date"
          type="date"
          value={date}
          min={MIN_AT_DATE}
          max={MAX_AT_DATE}
          onChange={(e) => setDate((prev) => clampAtDate(e.target.value, prev))}
        />
        {date !== today && (
          <button onClick={() => setDate(today)}>{t("Today")}</button>
        )}
      </div>

      {!isLatest && (
        <p className={styles.notice}>
          {t(
            "The sky is computed against the current chart version, not the historical version you are viewing.",
          )}
        </p>
      )}

      <section
        aria-label={t("Sky on the selected date")}
        aria-busy={sky.kind === "loading"}
      >
        <h3 className={styles.sectionTitle}>
          {t("Sky on {date}", { date: formatBirthDate(date, t.lang) })}
        </h3>
        {sky.kind === "loading" && (
          <p className={styles.muted}>
            {t("Computing the sky for {date}…", { date: formatBirthDate(date, t.lang) })}
          </p>
        )}
        {sky.kind === "offline" && (
          <div className={styles.notice} role="status">
            <p>
              {t(
                "The sky view needs a live connection — it is computed fresh for the picked date and never stored. Your notes below may also be unavailable offline.",
              )}
            </p>
            <button onClick={() => void loadSky(date)}>{t("Retry")}</button>
          </div>
        )}
        {sky.kind === "error" && (
          <div className={styles.notice} role="status">
            <p>{t("Could not compute the sky for that date.")}</p>
            <button onClick={() => void loadSky(date)}>{t("Retry")}</button>
          </div>
        )}
        {sky.kind === "data" && (
          <>
            <TransitPositionsTable
              placements={sky.data.placements}
              showHouses={!sky.data.natal.isSolarChart}
            />
            <h4 className={styles.subTitle}>{t("Aspects to the natal chart")}</h4>
            <TransitAspectList
              aspects={sky.data.crossAspects}
              prose={sky.data.prose}
              moonUncertain={sky.data.natal.moonUncertain}
              moonReason={moonReason}
              emptyText={t(
                "No transiting planet was within orb of a natal placement on this date (transits use tight orbs: 3° for the luminaries, 2° otherwise).",
              )}
            />
          </>
        )}
      </section>

      <section aria-label={t("Journal notes")}>
        <h3 className={styles.sectionTitle}>{t("Notes")}</h3>

        <div className={styles.addForm}>
          <label htmlFor="journal-draft" className={styles.muted}>
            {t("New note for {date}", { date: formatBirthDate(date, t.lang) })}
          </label>
          <textarea
            dir="auto"
            id="journal-draft"
            rows={4}
            maxLength={10_000}
            value={draft}
            placeholder={t("What happened, how it felt, what you noticed…")}
            onChange={(e) => setDraft(e.target.value)}
          />
          <MoodPicker value={draftMood} onChange={setDraftMood} />
          <input
            type="text"
            dir="auto"
            value={draftTags}
            placeholder={t("Tags, comma-separated (work, dreams…)")}
            aria-label={t("Tags, comma-separated")}
            onChange={(e) => setDraftTags(e.target.value)}
          />
          <button
            onClick={() => void addEntry()}
            disabled={saving || draft.trim() === ""}
          >
            {saving ? t("Saving…") : t("Add note")}
          </button>
        </div>
        {saveError && (
          <p className={styles.error} role="alert">
            {saveError}
          </p>
        )}

        {entries.kind === "loading" && (
          <p className={styles.muted}>{t("Loading notes…")}</p>
        )}
        {entries.kind === "offline" && (
          <div className={styles.notice} role="status">
            <p>{t("Notes need a connection to load.")}</p>
            <button onClick={() => void loadEntries()}>{t("Retry")}</button>
          </div>
        )}
        {entries.kind === "error" && (
          <div className={styles.notice} role="status">
            <p>{t("Could not load notes.")}</p>
            <button onClick={() => void loadEntries()}>{t("Retry")}</button>
          </div>
        )}
        {entries.kind === "data" &&
          (entries.entries.length === 0 ? (
            <p className={styles.muted}>
              {t(
                "No notes yet. Pick a date, see its sky, and write down what it looked like on the ground.",
              )}
            </p>
          ) : (
            <FilteredEntries
              profileId={profileId}
              entries={entries.entries}
              filterPlanet={filterPlanet}
              filterAspect={filterAspect}
              filterMood={filterMood}
              filterTag={filterTag}
              onFilterPlanet={setFilterPlanet}
              onFilterAspect={setFilterAspect}
              onFilterMood={setFilterMood}
              onFilterTag={setFilterTag}
              onChanged={loadEntries}
              onViewDate={setDate}
            />
          ))}
      </section>
      </div>
    </div>
  );
}

/** 5-button mood scale; pressing the active mood again clears it. */
function MoodPicker({
  value,
  onChange,
}: {
  value: JournalMood | null;
  onChange: (m: JournalMood | null) => void;
}) {
  const t = useT();
  return (
    <div className={styles.moodRow} role="group" aria-label={t("Mood")}>
      <span className={styles.muted}>{t("Mood")}</span>
      {JOURNAL_MOODS.map((m) => (
        <button
          key={m}
          type="button"
          className={styles.moodBtn}
          aria-pressed={value === m}
          onClick={() => onChange(value === m ? null : m)}
        >
          {t(MOOD_LABELS[m])}
        </button>
      ))}
    </div>
  );
}

const FILTER_PLANETS: Planet[] = [
  "sun",
  "moon",
  "mercury",
  "venus",
  "mars",
  "jupiter",
  "saturn",
  "uranus",
  "neptune",
  "pluto",
];

const FILTER_ASPECTS: AspectType[] = [
  "conjunction",
  "sextile",
  "square",
  "trine",
  "opposition",
];

function FilteredEntries({
  profileId,
  entries,
  filterPlanet,
  filterAspect,
  filterMood,
  filterTag,
  onFilterPlanet,
  onFilterAspect,
  onFilterMood,
  onFilterTag,
  onChanged,
  onViewDate,
}: {
  profileId: number;
  entries: EntryJson[];
  filterPlanet: Planet | "";
  filterAspect: AspectType | "";
  filterMood: JournalMood | "";
  filterTag: string;
  onFilterPlanet: (p: Planet | "") => void;
  onFilterAspect: (a: AspectType | "") => void;
  onFilterMood: (m: JournalMood | "") => void;
  onFilterTag: (t: string) => void;
  onChanged: () => Promise<void>;
  onViewDate: (date: string) => void;
}) {
  const t = useT();
  const skyActive = filterPlanet !== "" || filterAspect !== "";
  const active = skyActive || filterMood !== "" || filterTag !== "";
  const allTags = useMemo(() => {
    const seen = new Set<string>();
    for (const e of entries) for (const tag of e.tags) seen.add(tag);
    return [...seen].sort();
  }, [entries]);
  const shown = useMemo(() => {
    if (!active) return entries;
    return entries.filter((e) => {
      if (
        skyActive &&
        !e.sky?.crossAspects.some(
          (c) =>
            (filterPlanet === "" || c.a === filterPlanet) &&
            (filterAspect === "" || c.type === filterAspect),
        )
      ) {
        return false;
      }
      if (filterMood !== "" && e.mood !== filterMood) return false;
      if (filterTag !== "" && !e.tags.includes(filterTag)) return false;
      return true;
    });
  }, [entries, active, skyActive, filterPlanet, filterAspect, filterMood, filterTag]);

  return (
    <>
      <div className={styles.dateRow}>
        <label htmlFor="journal-filter-planet" className={styles.muted}>
          {t("Sky filter")}
        </label>
        <select
          id="journal-filter-planet"
          value={filterPlanet}
          onChange={(e) => onFilterPlanet(e.target.value as Planet | "")}
        >
          <option value="">{t("Any transiting planet")}</option>
          {FILTER_PLANETS.map((p) => (
            <option key={p} value={p}>
              {t(PLANET_NAMES[p])}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Aspect filter")}
          value={filterAspect}
          onChange={(e) => onFilterAspect(e.target.value as AspectType | "")}
        >
          <option value="">{t("Any aspect")}</option>
          {FILTER_ASPECTS.map((a) => (
            <option key={a} value={a}>
              {t(ASPECT_NAMES[a])}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Mood filter")}
          value={filterMood}
          onChange={(e) => onFilterMood(e.target.value as JournalMood | "")}
        >
          <option value="">{t("Any mood")}</option>
          {JOURNAL_MOODS.map((m) => (
            <option key={m} value={m}>
              {t(MOOD_LABELS[m])}
            </option>
          ))}
        </select>
        {allTags.length > 0 && (
          <select
            aria-label={t("Tag filter")}
            value={filterTag}
            onChange={(e) => onFilterTag(e.target.value)}
          >
            <option value="">{t("Any tag")}</option>
            {allTags.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>
        )}
      </div>
      {active && (
        <p className={styles.muted}>
          {t("{shown} of {total} notes match", {
            shown: shown.length,
            total: entries.length,
          })}
          {skyActive &&
            ` ${t("(notes without a stored sky never match sky filters)")}`}
          .
        </p>
      )}
      <ul className={styles.entryList}>
        {shown.map((e) => (
          <EntryRow
            key={e.id}
            profileId={profileId}
            entry={e}
            onChanged={onChanged}
            onViewDate={onViewDate}
            onTagClick={onFilterTag}
          />
        ))}
      </ul>
    </>
  );
}

function EntryRow({
  profileId,
  entry,
  onChanged,
  onViewDate,
  onTagClick,
}: {
  profileId: number;
  entry: EntryJson;
  onChanged: () => Promise<void>;
  onViewDate: (date: string) => void;
  onTagClick: (tag: string) => void;
}) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(entry.bodyMd);
  const [mood, setMood] = useState<JournalMood | null>(entry.mood);
  const [tagsText, setTagsText] = useState(entry.tags.join(", "));
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  async function save() {
    const bodyMd = text.trim();
    if (bodyMd === "" || busy) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/profiles/${profileId}/journal/${entry.id}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          // Always send all three so the edit form is the source of truth —
          // one Save can clear a mood (null) or the tags ([]).
          body: JSON.stringify({
            bodyMd,
            mood,
            tags: parseTagsInput(tagsText),
          }),
        },
      );
      if (res.ok) {
        setEditing(false);
        await onChanged();
      }
    } catch {
      // Keep the editor open with the unsaved text.
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/profiles/${profileId}/journal/${entry.id}`,
        { method: "DELETE" },
      );
      if (res.ok) {
        announceUndo({
          message: t("Note from {date} moved to the Trash.", {
            date: formatBirthDate(entry.entryDate, t.lang),
          }),
          restore: () => restoreFromTrash("journal", entry.id),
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

  const edited = entry.updatedAt !== entry.createdAt;

  return (
    <li className={styles.entry}>
      <div className={styles.entryHeader}>
        <button
          className={styles.entryDate}
          onClick={() => onViewDate(entry.entryDate)}
          title={t("Show this date's sky")}
        >
          {formatBirthDate(entry.entryDate, t.lang)}
        </button>
        <span className={styles.entryActions}>
          {!editing && (
            <Link
              href={momentHref(profileId, "transits", entry.entryDate)}
              title={t("Open this day on the Transits tab")}
            >
              {t("Transits")}
            </Link>
          )}
          {!editing && (
            <Link
              href={skyHref(entry.entryDate)}
              title={t("Cast the full chart for noon that day")}
            >
              {t("Sky")}
            </Link>
          )}
          {!editing && (
            <button
              onClick={() => {
                setText(entry.bodyMd);
                setMood(entry.mood);
                setTagsText(entry.tags.join(", "));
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
              <button onClick={() => setConfirmingDelete(false)}>{t("Cancel")}</button>
            </>
          ) : (
            <button onClick={() => setConfirmingDelete(true)}>{t("Delete")}</button>
          )}
        </span>
      </div>
      {editing ? (
        <div className={styles.addForm}>
          <textarea
            dir="auto"
            rows={4}
            maxLength={10_000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-label={t("Edit note")}
          />
          <MoodPicker value={mood} onChange={setMood} />
          <input
            type="text"
            dir="auto"
            value={tagsText}
            placeholder={t("Tags, comma-separated")}
            aria-label={t("Tags, comma-separated")}
            onChange={(e) => setTagsText(e.target.value)}
          />
          <span className={styles.entryActions}>
            <button
              onClick={() => void save()}
              disabled={busy || text.trim() === ""}
            >
              {busy ? t("Saving…") : t("Save")}
            </button>
            <button onClick={() => setEditing(false)}>{t("Cancel")}</button>
          </span>
        </div>
      ) : (
        <>
          <div className={styles.entryBody} dir="auto">
            <Markdown md={entry.bodyMd} />
          </div>
          {(entry.mood !== null || entry.tags.length > 0) && (
            <ul className={styles.skyChips} aria-label={t("Mood and tags")}>
              {entry.mood !== null && (
                <li className={styles.moodChip}>
                  {t("Mood: {mood}", { mood: t(MOOD_LABELS[entry.mood]) })}
                </li>
              )}
              {entry.tags.map((tag) => (
                <li key={tag} className={styles.skyChip}>
                  <button
                    type="button"
                    className={styles.tagChip}
                    onClick={() => onTagClick(tag)}
                    title={t("Filter notes by this tag")}
                  >
                    #{tag}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {entry.sky && (
        <details className={styles.skyDetails}>
          <summary>{t("Sky at this entry")}</summary>
          <p className={styles.muted}>
            {t(
              "Saved against chart v{version} ({engine} {engineVersion}). The date button above shows the live recompute.",
              {
                version: entry.sky.natalVersion,
                engine: entry.sky.engine.name,
                engineVersion: entry.sky.engine.version,
              },
            )}
          </p>
          {entry.sky.crossAspects.length === 0 ? (
            <p className={styles.muted}>
              {t("No transiting planet was within orb of a natal placement.")}
            </p>
          ) : (
            <ul className={styles.skyChips}>
              {entry.sky.crossAspects.map((c) => (
                <li key={`${c.a}-${c.b}-${c.type}`} className={styles.skyChip}>
                  <span aria-hidden="true">{PLANET_GLYPH_CHARS[c.a]}</span>{" "}
                  {t("{planet} {aspect} natal", {
                    planet: t(PLANET_NAMES[c.a]),
                    aspect: t(ASPECT_NAMES[c.type]).toLowerCase(),
                  })}{" "}
                  <span aria-hidden="true">{PLANET_GLYPH_CHARS[c.b]}</span>{" "}
                  {t(PLANET_NAMES[c.b])}{" "}
                  <span className={styles.muted}>({c.orb.toFixed(1)}°)</span>
                </li>
              ))}
            </ul>
          )}
        </details>
      )}
      {edited && !editing && <p className={styles.muted}>{t("Edited")}</p>}
    </li>
  );
}
