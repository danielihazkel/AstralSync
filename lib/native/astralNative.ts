import { Capacitor, registerPlugin } from "@capacitor/core";

/**
 * The app's own native bridge: the few things the Android shell needs that
 * no installed Capacitor plugin does. One local plugin
 * (android/app/src/main/java/com/astralsync/app/AstralNativePlugin.java)
 * instead of a dependency per feature.
 *
 * Every call is a no-op promise on the web — `isNativeApp()` first when a
 * caller needs to know.
 */
export interface AstralNativePlugin {
  /**
   * Paint the status and navigation bars (Android 14 and older, where the
   * bars are opaque; newer versions draw the page behind them). Colours are
   * `#rrggbb`.
   */
  setBarColors(options: { status: string; navigation: string }): Promise<void>;
  /**
   * Open the system print dialog for the page on screen (it offers "Save
   * as PDF"). `name` is the print job and default file name.
   */
  print(options: { name: string }): Promise<void>;
  /** Read a secret (lib/native/secretStore.ts). `value` is absent when
   *  nothing is stored under the name. */
  secretGet(options: { name: string }): Promise<{ value?: string }>;
  /** Store a secret, encrypted with a Keystore key. */
  secretSet(options: { name: string; value: string }): Promise<void>;
  secretRemove(options: { name: string }): Promise<void>;
}

export const AstralNative = registerPlugin<AstralNativePlugin>("AstralNative");

/** True inside the Android app's WebView. */
export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}
