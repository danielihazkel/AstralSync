import { normalizePath } from "./backStack";

/**
 * The app's sections, once, for both navigations: the header row on wide
 * screens (components/nav/SiteNav.tsx) and the bottom tab bar on phones
 * (components/nav/BottomTabs.tsx). Labels are English UI keys, rendered
 * through t(). Pure and client-safe.
 */

export interface NavLink {
  href: string;
  label: string;
}

/** The header's destinations. "Sky now" is the chart of the moment — not
 *  a person's natal chart, which lives under Profiles. */
export const NAV_LINKS: ReadonlyArray<NavLink> = [
  { href: "/", label: "Today" },
  { href: "/profiles", label: "Profiles" },
  { href: "/synastry", label: "Synastry" },
  { href: "/journal", label: "Journal" },
  { href: "/calendar", label: "Calendar" },
  { href: "/ephemeris", label: "Ephemeris" },
  { href: "/chart", label: "Sky now" },
  { href: "/onboarding", label: "New profile" },
  { href: "/settings", label: "Settings" },
];

/** Whether `href` is the section the current path sits in. Today owns only
 *  the first screen; Profiles owns the list and every profile page
 *  (`/profile?id=`, `/profile/edit?id=` — the pathname is what arrives
 *  here); the rest own their prefix. */
export function isCurrentSection(href: string, path: string): boolean {
  const p = normalizePath(path);
  if (href === "/") return p === "/";
  if (href === "/profiles") return /^\/profiles?(\/|$)/.test(p);
  return p === href || p.startsWith(`${href}/`);
}

export type BottomTabId = "today" | "profiles" | "calendar" | "journal" | "more";

/** The phone's five tabs. Everything without a tab of its own lives on the
 *  More page. */
export const BOTTOM_TABS: ReadonlyArray<NavLink & { id: BottomTabId }> = [
  { id: "today", href: "/", label: "Today" },
  { id: "profiles", href: "/profiles", label: "Profiles" },
  { id: "calendar", href: "/calendar", label: "Calendar" },
  { id: "journal", href: "/journal", label: "Journal" },
  { id: "more", href: "/more", label: "More" },
];

/** What the More page lists: every header destination that has no tab. */
export const MORE_LINKS: ReadonlyArray<NavLink & { hint: string }> = [
  { href: "/synastry", label: "Synastry", hint: "Two charts side by side" },
  { href: "/chart", label: "Sky now", hint: "The chart of this moment" },
  { href: "/ephemeris", label: "Ephemeris", hint: "Planet positions, month by month" },
  { href: "/onboarding", label: "New profile", hint: "Add a birth chart" },
  { href: "/settings", label: "Settings", hint: "Language, AI, orbs, your data" },
];

/** The tab a path belongs to — exactly one, so one tab is always lit. A new
 *  chart is filed under Profiles; anything unclaimed falls to More. */
export function bottomTabForPath(path: string): BottomTabId {
  const p = normalizePath(path);
  if (p === "/") return "today";
  if (/^\/profiles?(\/|$)/.test(p) || p === "/onboarding") return "profiles";
  if (p === "/calendar" || p.startsWith("/calendar/")) return "calendar";
  if (p === "/journal" || p.startsWith("/journal/")) return "journal";
  return "more";
}
