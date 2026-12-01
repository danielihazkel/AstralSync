"use client";

import { saveFile } from "@/components/saveFile";

/** Hand a built .ics text to the user as a file (download, or the Android
 *  share sheet). */
export function downloadIcs(ics: string, baseName: string): void {
  void saveFile(new Blob([ics], { type: "text/calendar;charset=utf-8" }), `${baseName}.ics`).catch(
    (e) => console.error("Saving the file failed", e),
  );
}
