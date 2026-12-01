import { loadContentBundle } from "./contentSource";
import { installFetchShim } from "./fetchShim";

/**
 * Offline Android build: before anything reads data, load the content
 * library bundle (lib/content.ts reads it synchronously) and route
 * `fetch("/api/…")` to the bundled handlers. Idempotent.
 */
export const IS_MOBILE_BUILD = true;

let started: Promise<void> | null = null;

export function startMobileRuntime(): Promise<void> {
  started ??= (async () => {
    await loadContentBundle();
    await installFetchShim();
  })().catch((e) => {
    started = null;
    throw e;
  });
  return started;
}
