"use client";

import { saveJson } from "@/components/downloadJson";
import type { SaveResult } from "@/components/saveFile";
import { recordBackup } from "@/lib/backupReminder";
import { collectSettingsBundle } from "@/lib/settingsBundle";

/**
 * Save the whole-installation bundle (every profile, the pairs' data,
 * optionally this browser's settings) and note the backup for the
 * reminder. Shared by Settings → Your data and the home-page reminder.
 *
 * The backup is recorded only when the file actually went somewhere: on the
 * phone, closing the share sheet without picking a destination leaves the
 * reminder as it was. Throws when the export cannot be produced or saved.
 */
export async function exportAllToFile(withSettings: boolean): Promise<SaveResult> {
  const res = await fetch("/api/profiles/export");
  if (!res.ok) throw new Error(`export failed: ${res.status}`);
  const bundle = (await res.json()) as Record<string, unknown>;
  if (withSettings) bundle.settings = collectSettingsBundle();
  const stamp = new Date().toISOString().slice(0, 10);
  const result = await saveJson(bundle, `astralsync-all-profiles-${stamp}`);
  if (result === "saved") recordBackup();
  return result;
}
