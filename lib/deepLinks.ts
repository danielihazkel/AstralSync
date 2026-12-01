/**
 * Links into the Android app from outside it: the three shortcuts on a long
 * press of the app icon (android/app/src/main/res/xml/shortcuts.xml open
 * `astralsync://note`, `astralsync://transits`, `astralsync://sky`), plus
 * `astralsync://today`.
 *
 * A closed list: a URL names one of these places or it is ignored. Nothing
 * from the URL is ever used as a path, so no outside link can steer the app
 * to an arbitrary page or action. Pure and client-safe;
 * components/mobile/NativeChrome.tsx listens and navigates.
 */

export type DeepLinkTarget = "today" | "note" | "transits" | "sky";

export const DEEP_LINK_SCHEME = "astralsync";

const TARGETS: readonly DeepLinkTarget[] = ["today", "note", "transits", "sky"];

/** `astralsync://note` → "note"; anything else → null. */
export function parseDeepLink(url: string | null | undefined): DeepLinkTarget | null {
  if (!url) return null;
  const m = /^astralsync:\/\/([a-z]+)\/?(?:[?#].*)?$/i.exec(url.trim());
  if (!m) return null;
  const name = m[1].toLowerCase();
  return (TARGETS as readonly string[]).includes(name) ? (name as DeepLinkTarget) : null;
}

/**
 * Where a target lives. "note" opens the first screen with today's note
 * field focused; "transits" needs a chart marked "this is me" and falls
 * back to the first screen without one.
 */
export function deepLinkHref(target: DeepLinkTarget, primaryId: number | null): string {
  switch (target) {
    case "today":
      return "/";
    case "note":
      return "/?note=1";
    case "transits":
      return primaryId === null ? "/" : `/profile?id=${primaryId}&tab=transits`;
    case "sky":
      return "/chart";
  }
}
