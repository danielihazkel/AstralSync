import type { PersistStatus } from "./store/persistence";

/**
 * Web build: nothing to start — the API is a real server. The offline
 * Android build aliases this module to runtimeEntry.mobile.ts
 * (next.config.ts), so the web bundle never pulls in the on-device store,
 * the bundled route handlers or their server dependencies. Every export
 * here mirrors one there, as its do-nothing web answer.
 */
export const IS_MOBILE_BUILD = false;

export async function startMobileRuntime(): Promise<void> {}

export function isStoreCorrupt(_e: unknown): boolean {
  return false;
}

export function damagedStoreData(): string | null {
  return null;
}

export async function startWithEmptyStore(): Promise<void> {}

export function storageStatus(): PersistStatus | null {
  return null;
}

/** Never dispatched on the web; the name is shared so listeners need no
 *  build check. Keep equal to STORAGE_STATUS_EVENT in lib/mobile/db.ts. */
export const STORAGE_STATUS_EVENT = "astralsync:storage-status";
export type { PersistStatus };
