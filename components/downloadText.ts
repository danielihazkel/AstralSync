"use client";

import { saveFile } from "@/components/saveFile";

/** Hand any text document to the user as a file (download, or the Android
 *  share sheet). */
export function downloadText(
  text: string,
  baseName: string,
  extension: string,
  mime: string,
): void {
  void saveFile(new Blob([text], { type: mime }), `${baseName}.${extension}`).catch((e) =>
    console.error("Saving the file failed", e),
  );
}
