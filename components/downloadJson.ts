"use client";

import { saveFile, type SaveResult } from "@/components/saveFile";

/**
 * Hand a JSON document to the user as a file and report whether it went
 * anywhere (see SaveResult) — for callers that act on the outcome, such as
 * recording a backup. Rejects when the file could not be written or shared.
 */
export function saveJson(data: unknown, baseName: string): Promise<SaveResult> {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  return saveFile(blob, `${baseName}.json`);
}

/** Hand a JSON document to the user as a file (download, or the Android
 *  share sheet). Fire and forget. */
export function downloadJson(data: unknown, baseName: string): void {
  void saveJson(data, baseName).catch((e) => console.error("Saving the file failed", e));
}
