import { loadContentBundle } from "./contentSource";
import {
  corruptStoreData,
  mobileStoreStatus,
  openMobileDb,
  startEmptyStore,
  STORAGE_STATUS_EVENT,
  StoreCorruptError,
} from "./db";
import { installFetchShim } from "./fetchShim";
import type { PersistStatus } from "./store/persistence";

/**
 * Offline Android build: before anything reads data, load the content
 * library bundle (lib/content.ts reads it synchronously), route
 * `fetch("/api/…")` to the bundled handlers, and open the saved data — so a
 * damaged save is found here, once, rather than as an error on every page.
 * Idempotent.
 */
export const IS_MOBILE_BUILD = true;

let started: Promise<void> | null = null;

export function startMobileRuntime(): Promise<void> {
  started ??= (async () => {
    await loadContentBundle();
    await installFetchShim();
    await openMobileDb();
  })().catch((e) => {
    started = null;
    throw e;
  });
  return started;
}

/** Whether a startup failure is "the saved data cannot be read" — the one
 *  failure the user can act on (components/mobile/MobileRuntime.tsx). */
export function isStoreCorrupt(e: unknown): boolean {
  return e instanceof StoreCorruptError;
}

/** The unreadable saved document, for the user to save a copy of. */
export function damagedStoreData(): string | null {
  return corruptStoreData();
}

/** Continue with an empty store; the damaged document stays set aside. */
export function startWithEmptyStore(): Promise<void> {
  return startEmptyStore();
}

/** How saving to the device is going; null on the web build. */
export function storageStatus(): PersistStatus | null {
  return mobileStoreStatus();
}

export { STORAGE_STATUS_EVENT };
export type { PersistStatus };
