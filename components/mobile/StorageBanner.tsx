"use client";

import { useEffect, useState } from "react";
import { useT } from "@/components/i18n/useT";
import { exportAllToFile } from "@/components/settings/exportAll";
import {
  STORAGE_STATUS_EVENT,
  storageStatus,
  type PersistStatus,
} from "@/lib/mobile/runtimeEntry";

/**
 * The Android app's "your changes aren't reaching the disk" notice. Saving
 * to the phone normally just works; when it stops (storage full, most
 * likely) the app keeps retrying, and this banner says so and offers the
 * one thing that still protects the data: a backup file, now. It also
 * reports, once, a start that had to fall back to the previous save.
 * Renders nothing on the web, where the status never changes.
 */
export default function StorageBanner() {
  const t = useT();
  const [status, setStatus] = useState<PersistStatus | null>(null);
  const [recoveredSeen, setRecoveredSeen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // A recovery is decided during startup, before this mounts.
    setStatus(storageStatus());
    const onStatus = (e: Event) => setStatus((e as CustomEvent<PersistStatus>).detail);
    window.addEventListener(STORAGE_STATUS_EVENT, onStatus);
    return () => window.removeEventListener(STORAGE_STATUS_EVENT, onStatus);
  }, []);

  if (!status) return null;

  async function backUp() {
    setBusy(true);
    try {
      await exportAllToFile(true);
    } catch (e) {
      console.error("Backup from the storage banner failed", e);
    } finally {
      setBusy(false);
    }
  }

  if (status.failing) {
    return (
      <div className="storageBanner" role="alert">
        <span>
          {t(
            "Your changes aren’t being saved on this phone right now — its storage may be full. AstralSync keeps trying; back up now so nothing is lost.",
          )}
        </span>
        <button type="button" onClick={() => void backUp()} disabled={busy}>
          {t("Back up now")}
        </button>
      </div>
    );
  }

  if (status.recovered && !recoveredSeen) {
    return (
      <div className="storageBanner" role="status">
        <span>
          {t(
            "The last save on this phone was damaged, so AstralSync opened the one before it. Your most recent changes may be missing.",
          )}
        </span>
        <button type="button" onClick={() => setRecoveredSeen(true)}>
          {t("Got it")}
        </button>
      </div>
    );
  }

  return null;
}
