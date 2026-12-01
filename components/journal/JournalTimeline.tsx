"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { momentHref } from "@/components/atDate";
import type { JournalMood } from "@/lib/journalMeta";
import { JOURNAL_MOODS } from "@/lib/journalMeta";
import {
  filterTimeline,
  timelineTags,
  type TimelineEntryData,
} from "@/lib/journalTimeline";
import EmptyState from "@/components/EmptyState";
import Markdown from "@/components/Markdown";
import { MOOD_LABELS } from "./moodLabels";
import { useT } from "@/components/i18n/useT";
import { formatCivilDate } from "@/lib/i18n/format";
import styles from "./journal.module.css";

/**
 * The global journal timeline: every profile's notes in one chronological
 * stream, filtered client-side (free text, mood, tag, profile). Read-only —
 * editing stays on each profile's Journal tab, one link away.
 */
export default function JournalTimeline({
  entries: initialEntries,
  nextCursor: initialCursor = null,
}: {
  entries: TimelineEntryData[];
  /** Cursor for the next /api/journal page; null when everything loaded. */
  nextCursor?: number | null;
}) {
  const t = useT();
  const [q, setQ] = useState("");
  const [mood, setMood] = useState<JournalMood | "">("");
  const [tag, setTag] = useState("");
  const [profileId, setProfileId] = useState<number | "">("");
  const [older, setOlder] = useState<TimelineEntryData[]>([]);
  const [cursor, setCursor] = useState<number | null>(initialCursor);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const entries = useMemo(
    () => [...initialEntries, ...older],
    [initialEntries, older],
  );

  async function loadMore() {
    if (cursor === null || loadingMore) return;
    setLoadingMore(true);
    setLoadError(false);
    try {
      const res = await fetch(`/api/journal?cursor=${cursor}`);
      if (!res.ok) throw new Error();
      const body = (await res.json()) as {
        entries: TimelineEntryData[];
        nextCursor: number | null;
      };
      setOlder((cur) => [...cur, ...body.entries]);
      setCursor(body.nextCursor);
    } catch {
      setLoadError(true);
    } finally {
      setLoadingMore(false);
    }
  }

  const profiles = useMemo(() => {
    const seen = new Map<number, string>();
    for (const e of entries) {
      if (!seen.has(e.profileId)) seen.set(e.profileId, e.displayName);
    }
    return [...seen.entries()].map(([id, displayName]) => ({
      id,
      displayName,
    }));
  }, [entries]);
  const tags = useMemo(() => timelineTags(entries), [entries]);
  const filtered = useMemo(
    () => filterTimeline(entries, { q, mood, tag, profileId }),
    [entries, q, mood, tag, profileId],
  );

  if (entries.length === 0) {
    return (
      <EmptyState
        glyph={"\u270e"}
        title={t("No journal entries yet")}
        hint={t(
          "Notes live on each profile's Journal tab — every entry also remembers what was in the sky that day.",
        )}
        action={{ href: "/", label: t("Open a profile") }}
      />
    );
  }

  return (
    <div className={styles.panel}>
      <div className={styles.addForm} role="search" aria-label={t("Filter entries")}>
        <input
          type="search"
          placeholder={t("Search notes and tags…")}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label={t("Search text")}
        />
        {profiles.length > 1 && (
          <select
            value={profileId}
            onChange={(e) =>
              setProfileId(e.target.value === "" ? "" : Number(e.target.value))
            }
            aria-label={t("Profile")}
          >
            <option value="">{t("All profiles")}</option>
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.displayName}
              </option>
            ))}
          </select>
        )}
        <select
          value={mood}
          onChange={(e) => setMood(e.target.value as JournalMood | "")}
          aria-label={t("Mood")}
        >
          <option value="">{t("Any mood")}</option>
          {JOURNAL_MOODS.map((m) => (
            <option key={m} value={m}>
              {t(MOOD_LABELS[m])}
            </option>
          ))}
        </select>
        {tags.length > 0 && (
          <select
            value={tag}
            onChange={(e) => setTag(e.target.value)}
            aria-label={t("Tag")}
          >
            <option value="">{t("Any tag")}</option>
            {tags.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>
        )}
      </div>

      {filtered.length === 0 ? (
        <p className={styles.muted}>{t("No entries match these filters.")}</p>
      ) : (
        <>
          <p className={styles.muted}>
            {t("{shown} of {total} entries", {
              shown: filtered.length,
              total: entries.length,
            })}
          </p>
          <ul className={styles.entryList}>
            {filtered.map((e) => (
              <li key={e.id} className={styles.entry}>
                <div className={styles.entryHeader}>
                  <span className={styles.entryDate}>
                    {formatCivilDate(t.lang, e.entryDate, { dateStyle: "medium" })}
                  </span>
                  <Link href={`/profile?id=${e.profileId}&tab=journal&date=${e.entryDate}`}>
                    {e.displayName}
                  </Link>
                  <Link
                    href={momentHref(e.profileId, "transits", e.entryDate)}
                    title={t("Open this day on the Transits tab")}
                  >
                    {t("Transits")}
                  </Link>
                </div>
                {(e.mood !== null || e.tags.length > 0) && (
                  <ul className={styles.skyChips}>
                    {e.mood !== null && (
                      <li className={styles.moodChip}>
                        {t("Mood: {mood}", { mood: t(MOOD_LABELS[e.mood]) })}
                      </li>
                    )}
                    {e.tags.map((tag) => (
                      <li key={tag} className={styles.tagChip}>
                        {tag}
                      </li>
                    ))}
                  </ul>
                )}
                <div className={styles.entryBody} dir="auto">
                  <Markdown md={e.bodyMd} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      {/* Outside the matches branch: a filter whose entries are all older
          than the loaded page must still be able to reach them. */}
      {cursor !== null && (
        <p className={styles.loadMoreRow}>
          <button
            className={styles.loadMore}
            onClick={() => void loadMore()}
            disabled={loadingMore}
          >
            {loadingMore ? t("Loading…") : t("Load older entries")}
          </button>
          {loadError && (
            <span className={styles.muted}> {t("Could not load more.")}</span>
          )}
        </p>
      )}
    </div>
  );
}
