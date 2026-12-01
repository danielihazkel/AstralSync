import type { CapacitorConfig } from "@capacitor/cli";

/**
 * The offline Android app: Capacitor wraps the static export in `out/`
 * (`npm run build:mobile`). Everything runs on the device — the in-page API
 * (lib/mobile/fetchShim.ts) answers `/api/*`, data lives in IndexedDB — and
 * only AI requests leave it, straight to the provider chosen in Settings.
 */
const config: CapacitorConfig = {
  appId: "com.astralsync.app",
  appName: "AstralSync",
  webDir: "out",
  android: {
    // The UI is dark by default; avoid a white flash before the CSS loads.
    backgroundColor: "#0b0d1a",
  },
  plugins: {
    LocalNotifications: {
      // res/drawable/ic_stat_astral.xml — a notification's small icon must
      // be a flat white shape; the launcher icon would show as a blank disc.
      smallIcon: "ic_stat_astral",
      iconColor: "#D4AF6A",
    },
  },
};

export default config;
