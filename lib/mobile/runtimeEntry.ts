/**
 * Web build: nothing to start — the API is a real server. The offline
 * Android build aliases this module to runtimeEntry.mobile.ts
 * (next.config.ts), so the web bundle never pulls in the on-device store,
 * the bundled route handlers or their server dependencies.
 */
export const IS_MOBILE_BUILD = false;

export async function startMobileRuntime(): Promise<void> {}
