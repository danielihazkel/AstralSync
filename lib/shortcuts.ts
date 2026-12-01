/**
 * Keyboard shortcuts — the pure half. GlobalShortcuts (the layout-mounted
 * client island) feeds every keydown through `resolveShortcut` and acts on
 * the returned action; keeping the mapping here makes the whole scheme
 * testable in node without a DOM. The command palette's item list is pure
 * too (`paletteCommands` + `filterCommands`).
 */

import { TABS, paramFromTab } from "@/components/profile/tabParam";

/** Dispatched on window by the `[` / `]` shortcuts; the month-paged views
 *  (Sky Calendar, Ephemeris, the Transits Calendar view) listen and shift
 *  their own month state — their state is component-local, so an event is
 *  the only global handle. */
export const MONTH_SHIFT_EVENT = "astralsync:month-shift";

/** Dispatched on window to open the command palette without a keyboard —
 *  the header's search button (components/nav/SearchButton.tsx). */
export const OPEN_PALETTE_EVENT = "astralsync:open-palette";

export type ShortcutAction =
  | { type: "palette" }
  | { type: "help" }
  | { type: "search" }
  | { type: "close" }
  | { type: "pending-g" }
  | { type: "go"; href: string }
  /** 0-based index into the profile TABS; only on the profile page. */
  | { type: "tab"; index: number }
  | { type: "month"; delta: -1 | 1 };

/** `g <key>` navigation targets. */
export const GO_TARGETS: Record<string, { href: string; label: string }> = {
  h: { href: "/", label: "Today" },
  p: { href: "/profiles", label: "Profiles" },
  y: { href: "/synastry", label: "Synastry" },
  j: { href: "/journal", label: "Journal" },
  c: { href: "/calendar", label: "Sky Calendar" },
  e: { href: "/ephemeris", label: "Ephemeris" },
  m: { href: "/chart", label: "Sky now (chart of the moment)" },
  n: { href: "/onboarding", label: "New profile" },
  s: { href: "/settings", label: "Settings" },
};

export interface KeyStroke {
  key: string;
  ctrl: boolean;
  meta: boolean;
  alt: boolean;
  /** True when the event target is an input, textarea, select or
   *  contenteditable — typing must never trigger bare-letter shortcuts. */
  editable: boolean;
}

// `path` is the location's pathname plus search: profiles are addressed by
// query string (`/profile?id=3`, `/profile/edit?id=3` — lib/routes.ts).
// The Android export serves pages with a trailing slash (`/profile/?id=3`),
// so both spellings count.
const PROFILE_PATH_RE = /^\/profile\/?\?(?:.*&)?id=(\d+)(?:&|$)/;
/** A profile page or any of its sub-pages (relocation, birth time, print). */
const PROFILE_AREA_RE = /^\/profile(?:\/[a-z/-]*)?\?(?:.*&)?id=(\d+)(?:&|$)/;

/** Pages with no `g` key, reachable from the palette. */
const EXTRA_PAGES: Array<{ href: string; label: string }> = [
  { href: "/synastry/group", label: "Group synastry grid" },
];

/** A profile's own pages beyond its tabs. */
const PROFILE_PAGES: Array<{ path: string; label: string }> = [
  { path: "relocation", label: "Relocation & astrocartography" },
  { path: "birth-time", label: "Birth time (sensitivity & rectification)" },
  { path: "print", label: "Printable report" },
  { path: "print/cycles", label: "Year-ahead report" },
  { path: "edit", label: "Edit birth data" },
];

/** One keydown → one action (or null). `pendingG` is true when the previous
 *  stroke was a bare "g" and its window is still open. */
export function resolveShortcut(
  k: KeyStroke,
  ctx: { pendingG: boolean; path: string },
): ShortcutAction | null {
  // The palette chord works everywhere, even mid-typing.
  if ((k.ctrl || k.meta) && !k.alt && k.key.toLowerCase() === "k") {
    return { type: "palette" };
  }
  if (k.key === "Escape") return { type: "close" };
  // Anything else stays inert while typing or with a modifier held.
  if (k.editable || k.ctrl || k.meta || k.alt) return null;

  if (ctx.pendingG) {
    const target = GO_TARGETS[k.key.toLowerCase()];
    if (target) return { type: "go", href: target.href };
    // fall through: an unknown second key cancels the chord silently, but
    // the first key of a new chord still counts below.
  }
  if (k.key === "g") return { type: "pending-g" };
  if (k.key === "?") return { type: "help" };
  if (k.key === "/") return { type: "search" };
  if (k.key === "[") return { type: "month", delta: -1 };
  if (k.key === "]") return { type: "month", delta: 1 };
  if (/^[1-9]$/.test(k.key) && PROFILE_PATH_RE.test(ctx.path)) {
    const index = Number(k.key) - 1;
    if (index < TABS.length) return { type: "tab", index };
  }
  return null;
}

/** The current location with the digit shortcut's tab selected (other
 *  params such as `version` are kept). */
export function tabHref(path: string, index: number): string {
  const url = new URL(path, "http://local");
  url.searchParams.set("tab", paramFromTab(TABS[index]));
  return url.pathname + url.search;
}

/** Rows for the `?` help overlay. Descriptions are English UI keys (the
 *  overlay renders them through t()); `page` carries the bare `g` target
 *  label so "Go to …" can be phrased per language. */
export const SHORTCUT_HELP: Array<{ keys: string; description: string; page?: string }> = [
  { keys: "Ctrl+K", description: "Command palette" },
  { keys: "?", description: "This overlay" },
  { keys: "/", description: "Focus the search field on the page" },
  ...Object.entries(GO_TARGETS).map(([key, t]) => ({
    keys: `g ${key}`,
    description: `Go to ${t.label}`,
    page: t.label,
  })),
  { keys: "1–9", description: "Profile tabs (on a profile page)" },
  { keys: "[ / ]", description: "Previous / next month (calendar pages)" },
  { keys: "Esc", description: "Close palette or overlay" },
];

// --- command palette ---------------------------------------------------------

export interface PaletteCommand {
  label: string;
  /** Profile-tab rows: the bare tab name (the label is "<tab> tab"). */
  tab?: string;
  href: string;
  group: "Pages" | "This profile" | "Profiles";
}

/** The palette's full item list for the current location. On a profile
 *  page or one of its sub-pages, that profile's tabs and own pages come
 *  too (they link into the same profile). */
export function paletteCommands(
  path: string,
  profiles: Array<{ id: number; displayName: string }>,
): PaletteCommand[] {
  const pages: PaletteCommand[] = [...Object.values(GO_TARGETS), ...EXTRA_PAGES].map(
    (t) => ({ label: t.label, href: t.href, group: "Pages" }),
  );
  const m = PROFILE_AREA_RE.exec(path);
  const tabs: PaletteCommand[] = m
    ? [
        ...TABS.map((t) => ({
          label: `${t} tab`,
          tab: t,
          href: `/profile?id=${m[1]}&tab=${paramFromTab(t)}`,
          group: "This profile" as const,
        })),
        ...PROFILE_PAGES.map((p) => ({
          label: p.label,
          href: `/profile/${p.path}?id=${m[1]}`,
          group: "This profile" as const,
        })),
      ]
    : [];
  const rows: PaletteCommand[] = profiles.map((p) => ({
    label: p.displayName,
    href: `/profile?id=${p.id}`,
    group: "Profiles",
  }));
  return [...pages, ...tabs, ...rows];
}

/** Case-insensitive substring filter; an empty query returns everything. */
export function filterCommands(
  commands: PaletteCommand[],
  query: string,
): PaletteCommand[] {
  const q = query.trim().toLowerCase();
  if (q === "") return commands;
  return commands.filter((c) => c.label.toLowerCase().includes(q));
}
