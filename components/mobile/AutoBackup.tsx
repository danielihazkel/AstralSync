"use client";

import { useEffect } from "react";
import {
  AUTO_BACKUP_DIR,
  autoBackupDue,
  autoBackupFileName,
  autoBackupsToPrune,
  exportHasProfiles,
  loadAutoBackup,
  saveAutoBackup,
} from "@/lib/autoBackup";
import { isNativeApp } from "@/lib/native/astralNative";
import { collectSettingsBundle } from "@/lib/settingsBundle";

/** Let the first screen settle before reading the whole store. */
const START_DELAY_MS = 8_000;

/**
 * Write the weekly automatic copy (lib/autoBackup.ts) — the Android app
 * only. Runs a few seconds after the app opens when a copy is due: the
 * whole export goes to Documents/AstralSync as a dated file and copies
 * beyond the newest few are removed. Silent on success; a failure is
 * recorded for Settings → Your data to show and tried again next time.
 */
export async function runAutoBackup(now: Date = new Date()): Promise<"written" | "skipped"> {
  const state = loadAutoBackup();
  if (!autoBackupDue(state, now)) return "skipped";
  const res = await fetch("/api/profiles/export");
  if (!res.ok) throw new Error(`export failed: ${res.status}`);
  const bundle = (await res.json()) as Record<string, unknown>;
  if (!exportHasProfiles(bundle)) return "skipped";
  bundle.settings = collectSettingsBundle();

  const { Filesystem, Directory, Encoding } = await import("@capacitor/filesystem");
  await Filesystem.writeFile({
    path: `${AUTO_BACKUP_DIR}/${autoBackupFileName(now)}`,
    data: JSON.stringify(bundle),
    directory: Directory.Documents,
    encoding: Encoding.UTF8,
    recursive: true,
  });
  saveAutoBackup({ ...state, lastAt: now.toISOString(), failed: false });

  // Tidy-up is best effort: an extra old copy does no harm.
  try {
    const listing = await Filesystem.readdir({
      path: AUTO_BACKUP_DIR,
      directory: Directory.Documents,
    });
    for (const name of autoBackupsToPrune(listing.files.map((f) => f.name))) {
      await Filesystem.deleteFile({
        path: `${AUTO_BACKUP_DIR}/${name}`,
        directory: Directory.Documents,
      });
    }
  } catch {
    // Files from an earlier install cannot be listed or removed by this one.
  }
  return "written";
}

export default function AutoBackup() {
  useEffect(() => {
    if (!isNativeApp()) return;
    const timer = setTimeout(() => {
      runAutoBackup().catch((e) => {
        console.error("Automatic backup failed", e);
        saveAutoBackup({ ...loadAutoBackup(), failed: true });
      });
    }, START_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);
  return null;
}
