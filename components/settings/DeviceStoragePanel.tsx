"use client";

import { useEffect, useState } from "react";
import { useT } from "@/components/i18n/useT";
import { runAutoBackup } from "@/components/mobile/AutoBackup";
import {
  AUTO_BACKUP_EVENT,
  loadAutoBackup,
  saveAutoBackup,
  type AutoBackupState,
} from "@/lib/autoBackup";
import { formatDate } from "@/lib/i18n/format";
import {
  STORAGE_STATUS_EVENT,
  storageStatus,
  type PersistStatus,
} from "@/lib/mobile/runtimeEntry";
import { isNativeApp } from "@/lib/native/astralNative";
import styles from "./settings.module.css";

function megabytes(chars: number): string {
  // The document is stored as text; one character is about one byte.
  return (chars / 1_048_576).toFixed(chars < 104_858 ? 2 : 1);
}

/**
 * Settings → Your data, Android app only: how much is stored on the phone
 * and when it was last saved, and the weekly automatic copy to
 * Documents/AstralSync (lib/autoBackup.ts) with its switch. Renders nothing
 * in a browser.
 */
export default function DeviceStoragePanel() {
  const t = useT();
  const [native, setNative] = useState(false);
  const [status, setStatus] = useState<PersistStatus | null>(null);
  const [auto, setAuto] = useState<AutoBackupState | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setNative(isNativeApp());
    setStatus(storageStatus());
    setAuto(loadAutoBackup());
    const onStatus = (e: Event) => setStatus((e as CustomEvent<PersistStatus>).detail);
    const onAuto = () => setAuto(loadAutoBackup());
    window.addEventListener(STORAGE_STATUS_EVENT, onStatus);
    window.addEventListener(AUTO_BACKUP_EVENT, onAuto);
    return () => {
      window.removeEventListener(STORAGE_STATUS_EVENT, onStatus);
      window.removeEventListener(AUTO_BACKUP_EVENT, onAuto);
    };
  }, []);

  if (!native || !auto) return null;

  async function copyNow() {
    setBusy(true);
    try {
      // Due immediately, whatever the last date was.
      saveAutoBackup({ ...loadAutoBackup(), enabled: true, lastAt: null });
      await runAutoBackup();
    } catch (e) {
      console.error("Automatic backup failed", e);
      saveAutoBackup({ ...loadAutoBackup(), failed: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {status && status.lastSize !== null && (
        <p className={styles.note} style={{ marginTop: 0 }}>
          {status.lastSavedAt
            ? t("Stored on this phone: {size} MB · last saved {time}.", {
                size: megabytes(status.lastSize),
                time: formatDate(t.lang, status.lastSavedAt, { timeStyle: "short" }),
              })
            : t("Stored on this phone: {size} MB.", { size: megabytes(status.lastSize) })}
        </p>
      )}
      <div className={styles.actions}>
        <label className={styles.check} style={{ flexBasis: "auto" }}>
          <input
            type="checkbox"
            checked={auto.enabled}
            onChange={(e) => saveAutoBackup({ ...auto, enabled: e.target.checked })}
          />{" "}
          {t("Keep a weekly copy in Documents/AstralSync on this phone")}
        </label>
        <button className={styles.reset} onClick={() => void copyNow()} disabled={busy}>
          {busy ? t("Copying…") : t("Copy now")}
        </button>
      </div>
      <p className={styles.note}>
        {auto.failed
          ? t("The last automatic copy could not be written to Documents/AstralSync.")
          : auto.lastAt
            ? t("Last automatic copy: {date}.", {
                date: formatDate(t.lang, auto.lastAt, { dateStyle: "medium" }),
              })
            : t("No automatic copy yet.")}{" "}
        {t(
          "Uninstalling the app or clearing its storage erases everything in it; these copies stay on the phone, and the newest three are kept. Restore one with the import below.",
        )}
      </p>
    </div>
  );
}
