"use client";

import { apiError } from "@/lib/connectivity";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  backupDue,
  daysSinceBackup,
  loadBackupState,
  saveBackupState,
  withCountingStarted,
  type BackupState,
} from "@/lib/backupReminder";
import { exportAllToFile } from "./exportAll";
import { useT } from "@/components/i18n/useT";
import styles from "./settings.module.css";

/**
 * The home page's backup nudge: when this browser's last whole export is
 * older than the chosen interval (Settings → Your data), offer one — a
 * click away, since a page cannot save a file on its own. Quiet on the
 * server render and until localStorage has been read.
 */
export default function BackupReminder() {
  const t = useT();
  const [state, setState] = useState<BackupState | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const now = new Date();
    const loaded = loadBackupState();
    const started = withCountingStarted(loaded, now);
    if (started !== loaded) saveBackupState(started);
    setState(started);
  }, []);

  if (state === null || !backupDue(state, new Date())) return null;
  const days = daysSinceBackup(state, new Date());

  async function backUp() {
    setBusy(true);
    setFailed(false);
    try {
      await exportAllToFile(true);
      setState(loadBackupState());
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  function snooze() {
    const next = {
      ...state!,
      snoozedUntil: new Date(Date.now() + 86_400_000).toISOString(),
    };
    saveBackupState(next);
    setState(next);
  }

  return (
    <aside className={styles.backupReminder} aria-label={t("Backup reminder")}>
      <p>
        {state.lastBackupAt
          ? t.n(
              days ?? 0,
              "Your last backup from this browser was {count} day ago.",
              "Your last backup from this browser was {count} days ago.",
            )
          : t(
              "Your charts, notes and readings have not been backed up from this browser yet.",
            )}{" "}
        {t("One file holds everything.")}
        {failed && ` ${apiError(t, "export")}`}
      </p>
      <span className={styles.backupActions}>
        <button className={styles.reset} onClick={() => void backUp()} disabled={busy}>
          {busy ? t("Exporting…") : t("Back up now")}
        </button>
        <button className={styles.reset} onClick={snooze}>
          {t("Tomorrow")}
        </button>
        <Link href="/settings#data">{t("Settings")}</Link>
      </span>
    </aside>
  );
}
