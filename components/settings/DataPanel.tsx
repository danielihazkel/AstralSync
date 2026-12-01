"use client";

import { apiError } from "@/lib/connectivity";
import { useEffect, useRef, useState } from "react";
import { downloadJson } from "@/components/downloadJson";
import ImportProfileButton from "@/components/profiles/ImportProfileButton";
import {
  BACKUP_INTERVALS,
  loadBackupState,
  saveBackupState,
  type BackupInterval,
  type BackupState,
} from "@/lib/backupReminder";
import { applySettingsBundle, collectSettingsBundle } from "@/lib/settingsBundle";
import { formatDate } from "@/lib/i18n/format";
import DeviceStoragePanel from "./DeviceStoragePanel";
import { exportAllToFile } from "./exportAll";
import { useT } from "@/components/i18n/useT";
import styles from "./settings.module.css";

/**
 * Settings → Your data: whole-installation export/import (every profile in
 * one file, plus the saved relationships between them, optionally with this
 * browser's preferences) and a settings-only bundle for moving preferences
 * between devices. Profile data comes from the server; preferences never
 * leave the browser except through these files. The backup reminder's
 * interval and the date of the last export live here too.
 */
export default function DataPanel() {
  const t = useT();
  const settingsInput = useRef<HTMLInputElement>(null);
  const [withSettings, setWithSettings] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [backup, setBackup] = useState<BackupState | null>(null);

  useEffect(() => {
    setBackup(loadBackupState());
  }, []);

  function changeInterval(intervalDays: BackupInterval) {
    const next = { ...(backup ?? loadBackupState()), intervalDays, snoozedUntil: null };
    saveBackupState(next);
    setBackup(next);
  }

  async function exportAll() {
    setBusy(true);
    setNotice(null);
    try {
      await exportAllToFile(withSettings);
      setBackup(loadBackupState());
    } catch {
      setNotice(apiError(t, "export"));
    } finally {
      setBusy(false);
    }
  }

  function exportSettings() {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadJson(collectSettingsBundle(), `astralsync-settings-${stamp}`);
  }

  async function importSettings(file: File) {
    setNotice(null);
    let data: unknown;
    try {
      data = JSON.parse(await file.text());
    } catch {
      setNotice(t("That file isn't valid JSON."));
      return;
    }
    // Accept a bare settings bundle or the settings block of an "export
    // all" file.
    const candidate =
      typeof data === "object" && data !== null && "settings" in data
        ? (data as { settings: unknown }).settings
        : data;
    if (applySettingsBundle(candidate)) {
      setNotice(t("Settings applied — reload the page to see every change."));
    } else {
      setNotice(t("That doesn't look like an AstralSync settings file."));
    }
  }

  return (
    <div>
      <DeviceStoragePanel />
      <div className={styles.actions}>
        <button className={styles.reset} onClick={() => void exportAll()} disabled={busy}>
          {busy ? t("Exporting…") : t("Export all profiles")}
        </button>
        <label className={styles.check} style={{ flexBasis: "auto" }}>
          <input
            type="checkbox"
            checked={withSettings}
            onChange={(e) => setWithSettings(e.target.checked)}
          />{" "}
          {t("include this browser’s settings")}
        </label>
      </div>
      <span className={styles.note}>
        {t(
          "Every profile with all its chart versions, readings, journal notes (with their mood, tags and pinned sky) and life events, plus your saved relationships and the AI text you paid for: cached forecasts, synastry readings, and discarded readings still in the Trash.",
        )}
      </span>
      {backup && (
        <div className={styles.actions}>
          <span className={styles.note} style={{ marginTop: 0 }}>
            {backup.lastBackupAt
              ? t("Last backup from this browser: {date}.", {
                  date: formatDate(t.lang, backup.lastBackupAt, { dateStyle: "medium" }),
                })
              : t("No backup from this browser yet.")}
          </span>
          <label className={styles.check} style={{ flexBasis: "auto" }}>
            {t("Remind me on the home page")}{" "}
            <select
              value={backup.intervalDays}
              onChange={(e) => changeInterval(Number(e.target.value) as BackupInterval)}
            >
              {BACKUP_INTERVALS.map((d) => (
                <option key={d} value={d}>
                  {d === 0 ? t("never") : t.n(d, "every {count} day", "every {count} days")}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      <div className={styles.actions}>
        <span className={styles.note} style={{ marginTop: 0 }}>
          {t("Restore a profile or a whole export:")}
        </span>
        <ImportProfileButton />
      </div>
      <div className={styles.actions}>
        <button className={styles.reset} onClick={exportSettings}>
          {t("Export settings only")}
        </button>
        <input
          ref={settingsInput}
          type="file"
          accept=".json,application/json"
          className={styles.hiddenInput}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void importSettings(file);
          }}
        />
        <button className={styles.reset} onClick={() => settingsInput.current?.click()}>
          {t("Import settings")}
        </button>
      </div>
      {notice && (
        <p className={styles.note} role="status">
          {notice}
        </p>
      )}
      <p className={styles.note}>
        {t(
          "Every profile export holds every chart version, reading and note — nothing held back. Settings (theme, orbs, home location, chart preferences) live in this browser only and travel through these files.",
        )}
      </p>
    </div>
  );
}
