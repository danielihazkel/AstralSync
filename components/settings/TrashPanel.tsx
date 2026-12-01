"use client";

import { apiError } from "@/lib/connectivity";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { TrashData } from "@/lib/trash";
import { formatBirthDate } from "@/components/format";
import { formatEventDate } from "@/lib/lifeEventMeta";
import { useT } from "@/components/i18n/useT";
import { formatDateTime } from "@/lib/i18n/format";
import type { UiLanguage } from "@/lib/appSettingsMeta";
import styles from "./settings.module.css";
import { useRefreshView } from "@/components/view/useView";

type State =
  | { kind: "loading" }
  | { kind: "data"; data: TrashData }
  | { kind: "error" };

const GENERATOR_LABEL: Record<string, string> = {
  llm: "AI reading",
  hebrew_llm: "Mazal AI reading",
  life_story: "Life Story reading",
  template: "reading",
};

function when(iso: string, lang: UiLanguage): string {
  return formatDateTime(lang, iso, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Settings → Trash: everything the Undo toast could have restored, for as
 * long as the user leaves it here. Restore puts an item back where it was;
 * "Delete forever" and "Empty trash" are the only irreversible deletes in
 * the app.
 */
export default function TrashPanel() {
  const t = useT();
  const refreshView = useRefreshView();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmEmpty, setConfirmEmpty] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/trash");
      if (!res.ok) throw new Error();
      setState({ kind: "data", data: await res.json() });
    } catch {
      setState({ kind: "error" });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(
    action: "restore" | "purge",
    kind: "profile" | "journal" | "reading" | "event",
    id: number,
  ) {
    const key = `${kind}:${id}`;
    setBusyKey(key);
    setNotice(null);
    const res = await fetch("/api/trash", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, kind, id }),
    }).catch(() => null);
    setBusyKey(null);
    if (!res) {
      setNotice(apiError(t, "reach"));
      return;
    }
    if (res.status === 409) {
      const { error } = (await res.json().catch(() => ({}))) as {
        error?: string;
      };
      setNotice(
        error === "event_limit"
          ? t(
              "That profile has reached the life-event limit — delete an event there first to restore this one.",
            )
          : t(
              "A new reading has been generated for that chart version since — discard it first to restore this one.",
            ),
      );
      return;
    }
    if (!res.ok && res.status !== 404) {
      setNotice(t("That didn't work — try again."));
      return;
    }
    await load();
    // Restored profiles and notes reappear on server-rendered pages.
    refreshView();
  }

  async function empty() {
    setBusyKey("empty");
    setNotice(null);
    const res = await fetch("/api/trash", { method: "DELETE" }).catch(() => null);
    setBusyKey(null);
    setConfirmEmpty(false);
    if (!res?.ok) {
      setNotice(t("Could not empty the Trash."));
      return;
    }
    await load();
  }

  if (state.kind === "loading") {
    return <p className={styles.note}>{t("Loading the Trash…")}</p>;
  }
  if (state.kind === "error") {
    return (
      <p className={styles.note}>
        {t("Could not load the Trash.")}{" "}
        <button className={styles.reset} onClick={() => void load()}>
          {t("Retry")}
        </button>
      </p>
    );
  }

  const { profiles, journalEntries, lifeEvents, readings } = state.data;
  const total =
    profiles.length + journalEntries.length + lifeEvents.length +
    readings.length;

  if (total === 0) {
    return (
      <p className={styles.note}>
        {t(
          "The Trash is empty. Deleted profiles, notes, life events and discarded AI readings wait here until you restore them or delete them for good.",
        )}
      </p>
    );
  }

  const row = (
    key: string,
    kind: "profile" | "journal" | "reading" | "event",
    id: number,
    label: React.ReactNode,
    meta: string,
  ) => (
    <li key={key} className={styles.trashRow}>
      <span className={styles.trashLabel}>
        {label}
        <span className={styles.note}> {meta}</span>
      </span>
      <span className={styles.trashActions}>
        <button
          className={styles.reset}
          onClick={() => void act("restore", kind, id)}
          disabled={busyKey !== null}
        >
          {t("Restore")}
        </button>
        <button
          className={styles.danger}
          onClick={() => void act("purge", kind, id)}
          disabled={busyKey !== null}
        >
          {t("Delete forever")}
        </button>
      </span>
    </li>
  );

  return (
    <div>
      {notice && (
        <p className={styles.note} role="status">
          {notice}
        </p>
      )}
      {profiles.length > 0 && (
        <>
          <h3 className={styles.trashGroup}>{t("Profiles")}</h3>
          <ul className={styles.trashList}>
            {profiles.map((p) =>
              row(
                `p${p.id}`,
                "profile",
                p.id,
                <strong>{p.displayName}</strong>,
                t("· born {date} · deleted {when}", {
                  date: formatBirthDate(p.birthDate, t.lang),
                  when: when(p.deletedAt, t.lang),
                }),
              ),
            )}
          </ul>
        </>
      )}
      {journalEntries.length > 0 && (
        <>
          <h3 className={styles.trashGroup}>{t("Journal notes")}</h3>
          <ul className={styles.trashList}>
            {journalEntries.map((e) =>
              row(
                `j${e.id}`,
                "journal",
                e.id,
                <>
                  <Link href={`/profile?id=${e.profileId}&tab=journal`}>
                    {e.displayName}
                  </Link>
                  , {formatBirthDate(e.entryDate, t.lang)}: <em>{e.excerpt}</em>
                </>,
                t("· deleted {when}", { when: when(e.deletedAt, t.lang) }),
              ),
            )}
          </ul>
        </>
      )}
      {lifeEvents.length > 0 && (
        <>
          <h3 className={styles.trashGroup}>{t("Life events")}</h3>
          <ul className={styles.trashList}>
            {lifeEvents.map((e) =>
              row(
                `e${e.id}`,
                "event",
                e.id,
                <>
                  <Link href={`/profile?id=${e.profileId}&tab=life-events`}>
                    {e.displayName}
                  </Link>
                  , {formatEventDate(e.eventDate, e.precision, t.lang)}:{" "}
                  <em>{e.title}</em>
                </>,
                t("· deleted {when}", { when: when(e.deletedAt, t.lang) }),
              ),
            )}
          </ul>
        </>
      )}
      {readings.length > 0 && (
        <>
          <h3 className={styles.trashGroup}>{t("Discarded AI readings")}</h3>
          <ul className={styles.trashList}>
            {readings.map((r) =>
              row(
                `r${r.id}`,
                "reading",
                r.id,
                <>
                  <Link href={`/profile?id=${r.profileId}&version=${r.version}`}>
                    {r.displayName}
                  </Link>{" "}
                  v{r.version}{" "}
                  {GENERATOR_LABEL[r.generator] ? t(GENERATOR_LABEL[r.generator]) : r.generator}:{" "}
                  <em>{r.excerpt}</em>
                </>,
                t("· discarded {when}", { when: when(r.discardedAt, t.lang) }),
              ),
            )}
          </ul>
        </>
      )}
      <p className={styles.note}>
        {confirmEmpty ? (
          <>
            {t.n(
              total,
              "Delete the {count} item forever?",
              "Delete all {count} items forever?",
            )}{" "}
            <button
              className={styles.danger}
              onClick={() => void empty()}
              disabled={busyKey !== null}
            >
              {busyKey === "empty" ? t("Emptying…") : t("Empty trash")}
            </button>{" "}
            <button className={styles.reset} onClick={() => setConfirmEmpty(false)}>
              {t("Cancel")}
            </button>
          </>
        ) : (
          <button className={styles.reset} onClick={() => setConfirmEmpty(true)}>
            {t("Empty trash")}
          </button>
        )}
      </p>
    </div>
  );
}
