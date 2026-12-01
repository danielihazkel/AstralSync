import type { TFunction } from "./i18n/translate";

/**
 * Where the app's own API lives decides what "offline" means.
 *
 * On the web build `/api/*` is a server: no network, no data. On the device
 * build (`BUILD_TARGET=mobile`, the Android app) the same routes run inside
 * the page against the on-device store (lib/mobile/fetchShim.ts), so charts,
 * notes, transits and cycles never need a connection — only the language
 * model does. Panels ask these two questions instead of reading
 * `navigator.onLine` themselves, which used to lock every local panel
 * behind "needs a connection" in airplane mode.
 *
 * Client-safe and pure apart from `navigator`.
 */

/** True in the Android (static export) build. Next inlines the variable. */
export function isDeviceBuild(): boolean {
  return process.env.NEXT_PUBLIC_BUILD_TARGET === "mobile";
}

function browserOnline(): boolean {
  return typeof navigator === "undefined" || navigator.onLine !== false;
}

/** Can the app's own `/api/*` be called right now? */
export function canReachApi(): boolean {
  return isDeviceBuild() || browserOnline();
}

/** Can a language-model provider be reached right now? */
export function canReachAi(): boolean {
  return browserOnline();
}

/** What failed, for `apiError`. */
export type ApiFailure =
  | "save"
  | "update"
  | "delete"
  | "discard"
  | "remove"
  | "import"
  | "export"
  | "request"
  | "reach";

/**
 * The message for a request that never got an answer. On the web the likely
 * cause is a stopped server, and saying so helps; on the device there is no
 * server to ask about. Every string is a literal `t("…")` so the Hebrew
 * parity test (lib/i18n/i18n.test.ts) sees both variants.
 */
export function apiError(t: TFunction, kind: ApiFailure): string {
  const device = isDeviceBuild();
  switch (kind) {
    case "save":
      return device
        ? t("Could not save — try again.")
        : t("Could not save — is the server running?");
    case "update":
      return device
        ? t("Could not update — try again.")
        : t("Could not update — is the server running?");
    case "delete":
      return device
        ? t("Delete failed — try again.")
        : t("Delete failed — is the server running?");
    case "discard":
      return device
        ? t("Discard failed — try again.")
        : t("Discard failed — is the server running?");
    case "remove":
      return device
        ? t("Could not remove — try again.")
        : t("Could not remove — is the server running?");
    case "import":
      return device
        ? t("Import failed — try again.")
        : t("Import failed — is the server running?");
    case "export":
      return device
        ? t("Export failed — try again.")
        : t("Export failed — is the server running?");
    case "request":
      return device
        ? t("Request failed — try again.")
        : t("Request failed — is the server running?");
    case "reach":
      return device
        ? t("That didn't work — try again.")
        : t("Could not reach the server.");
  }
}
