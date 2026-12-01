"use client";

import { saveFile } from "@/components/saveFile";

/** Hand a JSON document to the user as a file (download, or the Android
 *  share sheet). */
export function downloadJson(data: unknown, baseName: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  void saveFile(blob, `${baseName}.json`).catch((e) =>
    console.error("Saving the file failed", e),
  );
}
