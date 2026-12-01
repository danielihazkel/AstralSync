"use client";

import { Capacitor } from "@capacitor/core";
import { sanitizeFileName, triggerDownload } from "@/components/chart/exportSvg";

/** Whether the file reached somewhere. A browser download is always
 *  "saved" (the browser doesn't say otherwise); on Android "cancelled"
 *  means the share sheet was closed without choosing a destination. */
export type SaveResult = "saved" | "cancelled";

/** Where the Android app parks a file for the share sheet. */
const EXPORT_DIR = "exports";
/** Parked files older than this are deleted on the next save. */
const EXPORT_MAX_AGE_MS = 24 * 3_600_000;

/** The sanitized on-disk name for a requested file name (extension kept). */
export function exportFileName(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  return dot > 0
    ? `${sanitizeFileName(fileName.slice(0, dot))}${fileName.slice(dot)}`
    : sanitizeFileName(fileName);
}

/** The share plugin rejects with "Share canceled" when the sheet is
 *  dismissed — a decision, not a failure. */
export function isShareCancel(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /cancel/i.test(message);
}

/** Names of parked files past their age limit. Pure, for the test. */
export function staleExports(
  files: ReadonlyArray<{ name: string; mtime: number }>,
  nowMs: number,
  maxAgeMs: number = EXPORT_MAX_AGE_MS,
): string[] {
  return files.filter((f) => nowMs - f.mtime > maxAgeMs).map((f) => f.name);
}

/**
 * Save a generated file. Browsers get an ordinary download. Inside the
 * Android app a WebView can't honour `<a download>`, so the file is written
 * to the app's cache and handed to the system share sheet — "Save to
 * Files", Google Drive, e-mail, whatever the phone offers. That is also how
 * a backup leaves the phone.
 *
 * Throws when the file cannot be written or shared at all.
 */
export async function saveFile(blob: Blob, fileName: string): Promise<SaveResult> {
  const name = exportFileName(fileName);
  if (Capacitor.isNativePlatform()) {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([
      import("@capacitor/filesystem"),
      import("@capacitor/share"),
    ]);
    // Yesterday's exports have been shared or abandoned; don't let the
    // cache grow with every backup. Best effort — a failed tidy-up must
    // not block the save.
    try {
      const listing = await Filesystem.readdir({
        path: EXPORT_DIR,
        directory: Directory.Cache,
      });
      const old = staleExports(
        listing.files.filter((f) => f.type === "file"),
        Date.now(),
      );
      await Promise.all(
        old.map((n) =>
          Filesystem.deleteFile({ path: `${EXPORT_DIR}/${n}`, directory: Directory.Cache }),
        ),
      );
    } catch {
      // No exports folder yet, or a file in use.
    }
    const written = await Filesystem.writeFile({
      path: `${EXPORT_DIR}/${name}`,
      data: await blobToBase64(blob),
      directory: Directory.Cache,
      recursive: true,
    });
    try {
      await Share.share({ title: name, files: [written.uri] });
    } catch (e) {
      if (isShareCancel(e)) return "cancelled";
      throw e;
    }
    return "saved";
  }
  const url = URL.createObjectURL(blob);
  try {
    triggerDownload(url, name);
  } finally {
    // Delay revocation so the click's navigation can start.
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
  return "saved";
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result);
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
