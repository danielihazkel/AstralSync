/**
 * The Android app's weekly automatic copy — the pure half.
 *
 * Everything on the phone lives in the app's own storage, which Android
 * erases on uninstall or "Clear storage". A browser cannot write a file
 * without a click, but the app can: once a week it writes the whole export
 * to the phone's shared Documents folder (Documents/AstralSync), where it
 * survives both, and keeps the newest few. The runner is
 * components/mobile/AutoBackup.tsx; the manual export and its reminder
 * (lib/backupReminder.ts) are unchanged.
 *
 * State is per device (localStorage), every access guarded.
 */

export interface AutoBackupState {
  enabled: boolean;
  /** ISO instant of the last copy written. */
  lastAt: string | null;
  /** True when the last attempt failed (the folder was not writable). */
  failed: boolean;
}

export const DEFAULT_AUTO_BACKUP: AutoBackupState = {
  enabled: true,
  lastAt: null,
  failed: false,
};

export const AUTO_BACKUP_KEY = "backup.auto";
/** Folder inside the phone's Documents. */
export const AUTO_BACKUP_DIR = "AstralSync";
export const AUTO_BACKUP_INTERVAL_DAYS = 7;
export const AUTO_BACKUP_KEEP = 3;
/** Same-tab signal that the state changed (the Settings row re-reads). */
export const AUTO_BACKUP_EVENT = "astralsync:auto-backup";

const DAY_MS = 86_400_000;
const FILE_RE = /^astralsync-auto-(\d{4}-\d{2}-\d{2})\.json$/;

export function sanitizeAutoBackup(raw: unknown): AutoBackupState {
  if (typeof raw !== "object" || raw === null) return DEFAULT_AUTO_BACKUP;
  const o = raw as Record<string, unknown>;
  return {
    enabled: typeof o.enabled === "boolean" ? o.enabled : DEFAULT_AUTO_BACKUP.enabled,
    lastAt:
      typeof o.lastAt === "string" && !Number.isNaN(Date.parse(o.lastAt)) ? o.lastAt : null,
    failed: o.failed === true,
  };
}

export function loadAutoBackup(): AutoBackupState {
  try {
    const raw = localStorage.getItem(AUTO_BACKUP_KEY);
    return raw ? sanitizeAutoBackup(JSON.parse(raw)) : DEFAULT_AUTO_BACKUP;
  } catch {
    return DEFAULT_AUTO_BACKUP;
  }
}

export function saveAutoBackup(state: AutoBackupState): void {
  try {
    localStorage.setItem(AUTO_BACKUP_KEY, JSON.stringify(state));
    window.dispatchEvent(new Event(AUTO_BACKUP_EVENT));
  } catch {
    // Storage blocked: the copy simply runs again next time.
  }
}

/** Whether a copy should be written now. */
export function autoBackupDue(state: AutoBackupState, now: Date): boolean {
  if (!state.enabled) return false;
  if (state.lastAt === null) return true;
  return now.getTime() - Date.parse(state.lastAt) >= AUTO_BACKUP_INTERVAL_DAYS * DAY_MS;
}

/** The file for a copy made on `now` (local date — one file per day, so a
 *  second run the same day replaces the first). */
export function autoBackupFileName(now: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `astralsync-auto-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`;
}

/** Of the files in the folder, the automatic copies beyond the newest
 *  `keep`. Anything else in the folder is never touched. */
export function autoBackupsToPrune(names: readonly string[], keep = AUTO_BACKUP_KEEP): string[] {
  const ours = names.filter((n) => FILE_RE.test(n)).sort();
  return ours.slice(0, Math.max(0, ours.length - keep));
}

/** An export worth copying holds at least one profile — an empty app must
 *  not rotate real copies out with empty ones. */
export function exportHasProfiles(bundle: unknown): boolean {
  if (typeof bundle !== "object" || bundle === null) return false;
  const profiles = (bundle as { profiles?: unknown }).profiles;
  return Array.isArray(profiles) && profiles.length > 0;
}
