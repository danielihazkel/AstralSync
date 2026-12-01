"use client";

import { AstralNative, isNativeApp } from "@/lib/native/astralNative";

/**
 * Open the print dialog for the current page — "Save as PDF" is the export
 * path. A browser has `window.print()`; an Android WebView ignores it, so
 * the app asks the system print service directly, which lays the page out
 * with the same `@media print` styles and offers "Save as PDF" too.
 */
export async function printPage(jobName: string): Promise<void> {
  if (isNativeApp()) {
    await AstralNative.print({ name: jobName });
    return;
  }
  window.print();
}
