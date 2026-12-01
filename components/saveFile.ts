"use client";

import { Capacitor } from "@capacitor/core";
import { sanitizeFileName, triggerDownload } from "@/components/chart/exportSvg";

/**
 * Save a generated file. Browsers get an ordinary download. Inside the
 * Android app a WebView can't honour `<a download>`, so the file is written
 * to the app's cache and handed to the system share sheet — "Save to
 * Files", Google Drive, e-mail, whatever the phone offers. That is also how
 * a backup leaves the phone.
 */
export async function saveFile(blob: Blob, fileName: string): Promise<void> {
  const dot = fileName.lastIndexOf(".");
  const name =
    dot > 0
      ? `${sanitizeFileName(fileName.slice(0, dot))}${fileName.slice(dot)}`
      : sanitizeFileName(fileName);
  if (Capacitor.isNativePlatform()) {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([
      import("@capacitor/filesystem"),
      import("@capacitor/share"),
    ]);
    const written = await Filesystem.writeFile({
      path: name,
      data: await blobToBase64(blob),
      directory: Directory.Cache,
    });
    await Share.share({ title: name, files: [written.uri] });
    return;
  }
  const url = URL.createObjectURL(blob);
  try {
    triggerDownload(url, name);
  } finally {
    // Delay revocation so the click's navigation can start.
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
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
