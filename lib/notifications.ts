/**
 * Local transit notifications ("Mars squares your Sun tomorrow") — the pure
 * half. There is no push server: the app itself computes the next day's
 * exact transits from the bundled engine (the Today-dashboard scan) whenever
 * it is open, fires Notifications for hits inside the window, and leaves a
 * digest in the Cache API for the service worker's `periodicsync` handler to
 * check while the app is closed (where the browser supports it).
 *
 * Settings and the fired-keys ledger live in localStorage (per-browser, the
 * orbSettings stance); everything here is pure or try/catch-guarded so
 * node-env tests cover it without a DOM.
 */

import type { EclipseEvent } from "@astralsync/astro-core";
import type { CalendarAspectEvent } from "@/lib/transitCalendarCore";
import { describeEclipseContacts, type EclipseContact } from "@/lib/eclipseContacts";
import { ASPECT_NAMES, PLANET_NAMES } from "@/components/format";
import { intlLocale, makeT, type TFunction } from "./i18n/translate";

// --- settings ---------------------------------------------------------------

export interface NotifySettings {
  /** Master switch; requires granted browser permission to matter. */
  enabled: boolean;
  /** Profiles whose transits notify. Empty = none picked yet, which the
   *  scheduler treats as "the primary profile only". */
  profileIds: number[];
  /** Android app only: the local hour (0–23) the morning summary arrives. */
  hour: number;
}

/** When the Android app's morning summary arrives unless changed. */
export const DEFAULT_DIGEST_HOUR = 8;

export const DEFAULT_NOTIFY_SETTINGS: NotifySettings = {
  enabled: false,
  profileIds: [],
  hour: DEFAULT_DIGEST_HOUR,
};

/** Dispatched on window when the settings are saved, so the scheduler
 *  re-plans at once instead of on the next app start. */
export const NOTIFY_SETTINGS_EVENT = "astralsync:notify-settings";

/**
 * Which charts notify. An explicit pick wins. With none picked, the primary
 * chart — or, when no chart is marked primary, the oldest one (lowest id).
 * Nothing marks a primary automatically and trashing the primary clears the
 * mark, so "primary only" used to mean "nobody": notifications switched on
 * and silently never fired.
 */
export function notifiedProfileIds(
  profiles: ReadonlyArray<{ id: number; isPrimary: boolean }>,
  picked: readonly number[],
): number[] {
  if (!usesDefaultPick(profiles, picked)) {
    return profiles.filter((p) => picked.includes(p.id)).map((p) => p.id);
  }
  const primary = profiles.find((p) => p.isPrimary);
  if (primary) return [primary.id];
  if (profiles.length === 0) return [];
  return [Math.min(...profiles.map((p) => p.id))];
}

/** True when no picked chart is still live — nothing picked, or every pick
 *  since trashed — so the default chart notifies. A pick that went to the
 *  Trash must not leave notifications on and silent. */
export function usesDefaultPick(
  profiles: ReadonlyArray<{ id: number }>,
  picked: readonly number[],
): boolean {
  return !profiles.some((p) => picked.includes(p.id));
}

export const NOTIFY_SETTINGS_KEY = "notify.settings";
export const NOTIFY_FIRED_KEY = "notify.fired";

/** Pure: stored JSON → valid settings (anything malformed → defaults). */
export function sanitizeNotifySettings(raw: unknown): NotifySettings {
  if (typeof raw !== "object" || raw === null) return DEFAULT_NOTIFY_SETTINGS;
  const o = raw as Record<string, unknown>;
  return {
    enabled: o.enabled === true,
    profileIds: Array.isArray(o.profileIds)
      ? o.profileIds.filter(
          (v): v is number => Number.isInteger(v) && (v as number) > 0,
        )
      : [],
    hour:
      Number.isInteger(o.hour) && (o.hour as number) >= 0 && (o.hour as number) <= 23
        ? (o.hour as number)
        : DEFAULT_DIGEST_HOUR,
  };
}

export function loadNotifySettings(): NotifySettings {
  try {
    const raw = localStorage.getItem(NOTIFY_SETTINGS_KEY);
    return raw ? sanitizeNotifySettings(JSON.parse(raw)) : DEFAULT_NOTIFY_SETTINGS;
  } catch {
    return DEFAULT_NOTIFY_SETTINGS;
  }
}

export function saveNotifySettings(s: NotifySettings): void {
  try {
    if (!s.enabled && s.profileIds.length === 0 && s.hour === DEFAULT_DIGEST_HOUR) {
      localStorage.removeItem(NOTIFY_SETTINGS_KEY);
    } else {
      localStorage.setItem(NOTIFY_SETTINGS_KEY, JSON.stringify(s));
    }
  } catch {
    // Storage full/blocked — the session keeps the in-memory value.
  }
  try {
    window.dispatchEvent(new Event(NOTIFY_SETTINGS_EVENT));
  } catch {
    // No window (tests, a worker): nobody to tell.
  }
}

// --- building notifications -------------------------------------------------

export interface TransitNotification {
  /** Stable dedupe key — one notification per exact hit, ever. */
  key: string;
  title: string;
  body: string;
  /** ISO instant of the exact aspect. */
  atUtc: string;
}

export interface ProfileEvents {
  profileId: number;
  displayName: string;
  events: CalendarAspectEvent[];
  /** Eclipses landing on this chart (eclipseContacts non-empty). */
  eclipses?: Array<{ eclipse: EclipseEvent; contacts: EclipseContact[] }>;
}

/** "Mars square natal Sun", in the language of `t`. */
function transitContact(t: TFunction, e: Pick<CalendarAspectEvent, "a" | "b" | "type">): string {
  return t("{a} {aspect} natal {b}", {
    a: t(PLANET_NAMES[e.a]),
    aspect: t.lang === "en" ? ASPECT_NAMES[e.type].toLowerCase() : t(ASPECT_NAMES[e.type]),
    b: t(PLANET_NAMES[e.b]),
  });
}

/** Exact hits inside (now, now + windowHours] → notification payloads,
 *  soonest first. The Moon is not in the scan (transitCalendarCore's
 *  stance), so the volume stays civil. */
export function buildNotifications(
  profiles: ProfileEvents[],
  now: Date,
  windowHours = 24,
  /** Words the title and body; English (and the device's own date format)
   *  when omitted. */
  t: TFunction = makeT("en"),
  dateLocale: string | undefined = t.lang === "en" ? undefined : intlLocale(t.lang),
): TransitNotification[] {
  const lo = now.getTime();
  const hi = lo + windowHours * 3_600_000;
  const out: TransitNotification[] = [];
  const whenOf = (ms: number) =>
    new Date(ms).toLocaleString(dateLocale, {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  for (const p of profiles) {
    for (const e of p.events) {
      const at = Date.parse(e.utc);
      if (!(at > lo && at <= hi)) continue;
      const contact = transitContact(t, e);
      out.push({
        key: `${p.profileId}:${e.a}:${e.type}:${e.b}:${e.utc}`,
        title: `${contact} — ${p.displayName}`,
        body: `${t("Exact {when}", { when: whenOf(at) })}${e.retrograde ? " ℞" : ""}${
          e.pass.of > 1 ? ` ${t("(pass {n} of {of})", { n: e.pass.n, of: e.pass.of })}` : ""
        }`,
        atUtc: e.utc,
      });
    }
    for (const { eclipse, contacts } of p.eclipses ?? []) {
      const at = Date.parse(eclipse.peakUtc);
      if (!(at > lo && at <= hi) || contacts.length === 0) continue;
      const where = { contacts: describeEclipseContacts(contacts.slice(0, 1), t) };
      out.push({
        // Same five-part shape as an aspect key, so alreadyFired applies.
        key: `${p.profileId}:eclipse:${eclipse.kind}:${contacts[0].point}:${eclipse.peakUtc}`,
        title: `${
          eclipse.kind === "solar"
            ? t("Solar eclipse {contacts}", where)
            : t("Lunar eclipse {contacts}", where)
        } — ${p.displayName}`,
        body: t("Peak {when}", { when: whenOf(at) }),
        atUtc: eclipse.peakUtc,
      });
    }
  }
  return out.sort((a, b) => a.atUtc.localeCompare(b.atUtc));
}

// --- the Android app's morning summary --------------------------------------
//
// A browser can only notify while the page (or its service worker) runs, so
// the web build notifies about the next day whenever it opens. The Android
// app can hand the system a schedule: one summary per day that has exact
// transits, at the hour the user chose, planned two weeks ahead and
// re-planned every time the app opens. They fire with the app closed.

/** How far ahead the app schedules. Opening it at least this often keeps
 *  the summaries coming without a gap. */
export const DIGEST_DAYS = 14;
/** Contacts listed in one summary before "and N more". */
export const DIGEST_MAX_LINES = 4;
export const DIGEST_SCHEDULE_KEY = "notify.digest.scheduled";

export interface DailyDigest {
  /** Stable per civil day, so re-planning replaces instead of duplicating. */
  id: number;
  /** The local civil day summarised, "YYYY-MM-DD". */
  dayKey: string;
  /** When it should be shown. */
  at: Date;
  title: string;
  body: string;
  /** Where a tap leads: that day's transits for the first chart listed. */
  href: string;
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/** The local civil day of an instant. */
export function localDayKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** A day key as a notification id: 20261201 — unique, positive, 31-bit. */
export function digestId(dayKey: string): number {
  return Number(dayKey.replace(/-/g, ""));
}

/**
 * One summary per local day with exact hits, from today through `days`
 * days ahead. Each lists the day's contacts in time order (the chart's name
 * joins a line only when more than one chart is notified).
 *
 * A day's summary goes out at `hour`. If that hour has already passed
 * today, the summary is sent in a minute instead — but only when something
 * is still ahead today and today was not already delivered (`delivered`),
 * so reopening the app in the afternoon never repeats the morning's.
 */
export function buildDailyDigests(
  profiles: ProfileEvents[],
  now: Date,
  days: number,
  hour: number,
  t: TFunction = makeT("en"),
  opts: { delivered?: ReadonlySet<string>; dateLocale?: string } = {},
): DailyDigest[] {
  const dateLocale = opts.dateLocale ?? (t.lang === "en" ? undefined : intlLocale(t.lang));
  const delivered = opts.delivered ?? new Set<string>();
  const multi = profiles.length > 1;
  const first = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(first.getFullYear(), first.getMonth(), first.getDate() + days).getTime();

  interface Line {
    at: number;
    text: string;
    profileId: number;
  }
  const byDay = new Map<string, Line[]>();
  const add = (at: number, text: string, p: ProfileEvents) => {
    if (!(at >= first.getTime() && at < end)) return;
    const key = localDayKey(new Date(at));
    const time = new Date(at).toLocaleTimeString(dateLocale, {
      hour: "2-digit",
      minute: "2-digit",
    });
    const line = { at, text: `${time} ${text}${multi ? ` — ${p.displayName}` : ""}`, profileId: p.profileId };
    const list = byDay.get(key);
    if (list) list.push(line);
    else byDay.set(key, [line]);
  };

  for (const p of profiles) {
    for (const e of p.events) {
      add(
        Date.parse(e.utc),
        `${transitContact(t, e)}${e.retrograde ? " ℞" : ""}`,
        p,
      );
    }
    for (const { eclipse, contacts } of p.eclipses ?? []) {
      if (contacts.length === 0) continue;
      const where = { contacts: describeEclipseContacts(contacts.slice(0, 1), t) };
      add(
        Date.parse(eclipse.peakUtc),
        eclipse.kind === "solar"
          ? t("Solar eclipse {contacts}", where)
          : t("Lunar eclipse {contacts}", where),
        p,
      );
    }
  }

  const todayKey = localDayKey(now);
  const out: DailyDigest[] = [];
  for (const [dayKey, lines] of byDay) {
    lines.sort((a, b) => a.at - b.at);
    const [y, m, d] = dayKey.split("-").map(Number);
    let at = new Date(y, m - 1, d, hour);
    let shown = lines;
    if (at.getTime() <= now.getTime()) {
      // Only today can be late (earlier days are outside the window).
      shown = lines.filter((l) => l.at > now.getTime());
      if (dayKey !== todayKey || delivered.has(dayKey) || shown.length === 0) continue;
      at = new Date(now.getTime() + 60_000);
    }
    const listed = shown.slice(0, DIGEST_MAX_LINES).map((l) => l.text);
    const more = shown.length - listed.length;
    if (more > 0) listed.push(t("and {count} more", { count: more }));
    const only = profiles.length === 1 ? profiles[0].displayName : null;
    out.push({
      id: digestId(dayKey),
      dayKey,
      at,
      title: only
        ? t("Today’s transits — {name}", { name: only })
        : t("Today’s transits"),
      body: listed.join("\n"),
      href: `/profile?id=${shown[0].profileId}&tab=transits&at=${dayKey}`,
    });
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime());
}

/** What was scheduled last time, by day → the instant it was due. */
export function loadDigestSchedule(): Record<string, number> {
  try {
    const raw = localStorage.getItem(DIGEST_SCHEDULE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (typeof parsed !== "object" || parsed === null) return {};
    const out: Record<string, number> = {};
    for (const [key, at] of Object.entries(parsed)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(key) && typeof at === "number") out[key] = at;
    }
    return out;
  } catch {
    return {};
  }
}

export function saveDigestSchedule(schedule: Record<string, number>): void {
  try {
    localStorage.setItem(DIGEST_SCHEDULE_KEY, JSON.stringify(schedule));
  } catch {
    // Worst case: one repeated summary after a wipe.
  }
}

/** The days whose summary was due before `nowMs` — already shown. Pure. */
export function deliveredDays(schedule: Record<string, number>, nowMs: number): Set<string> {
  return new Set(Object.entries(schedule).filter(([, at]) => at <= nowMs).map(([key]) => key));
}

/** The record to keep after scheduling `digests`: them, plus the delivered
 *  days from the last few days (older ones can never matter again). Pure. */
export function nextDigestSchedule(
  previous: Record<string, number>,
  digests: readonly DailyDigest[],
  nowMs: number,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [key, at] of Object.entries(previous)) {
    if (at <= nowMs && nowMs - at < 3 * 86_400_000) out[key] = at;
  }
  for (const d of digests) out[d.dayKey] = d.at.getTime();
  return out;
}

// --- fired-keys ledger ------------------------------------------------------

/** How far apart two keys' instants may be and still be one hit. The scan
 *  refines each exact instant to about a second from a bracket that starts
 *  at "now", so the same hit lands on a slightly different millisecond on
 *  every open; and no pair repeats an aspect within hours (the Moon is not
 *  scanned). sw.src.js's dueNotifications mirrors this rule. */
export const SAME_HIT_MS = 3_600_000;

/** Split a key into its "profile:a:type:b" identity and its instant. */
function keyParts(key: string): { id: string; t: number } | null {
  const parts = key.split(":");
  if (parts.length < 5) return null;
  const t = Date.parse(parts.slice(4).join(":"));
  return Number.isFinite(t) ? { id: parts.slice(0, 4).join(":"), t } : null;
}

/** Whether `key` names a hit already in `fired` — the same key, or the same
 *  profile, pair and aspect within SAME_HIT_MS. Pure. */
export function alreadyFired(key: string, fired: Iterable<string>): boolean {
  const k = keyParts(key);
  for (const f of fired) {
    if (f === key) return true;
    const p = k && keyParts(f);
    if (p && p.id === k.id && Math.abs(p.t - k.t) < SAME_HIT_MS) return true;
  }
  return false;
}

/** Drop entries older than `maxAgeMs` — keys embed the exact instant, so a
 *  week-old entry can never match a future notification. Pure. */
export function pruneFired(
  fired: Record<string, number>,
  nowMs: number,
  maxAgeMs = 7 * 86_400_000,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [key, at] of Object.entries(fired)) {
    if (Number.isFinite(at) && nowMs - at < maxAgeMs) out[key] = at;
  }
  return out;
}

export function loadFiredKeys(nowMs: number): Record<string, number> {
  try {
    const raw = localStorage.getItem(NOTIFY_FIRED_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (typeof parsed !== "object" || parsed === null) return {};
    return pruneFired(parsed as Record<string, number>, nowMs);
  } catch {
    return {};
  }
}

/** Fold the keys the service worker fired while the app was closed (kept
 *  only in the digest) into the ledger, so the next open doesn't fire them
 *  again — and the rewritten digest keeps them. Pure. */
export function mergeFiredKeys(
  fired: Record<string, number>,
  digestFired: unknown,
  nowMs: number,
): Record<string, number> {
  const out = { ...fired };
  if (!Array.isArray(digestFired)) return out;
  for (const key of digestFired) {
    if (typeof key === "string" && !(key in out)) out[key] = nowMs;
  }
  return out;
}

export function saveFiredKeys(fired: Record<string, number>): void {
  try {
    localStorage.setItem(NOTIFY_FIRED_KEY, JSON.stringify(fired));
  } catch {
    // Best effort — worst case a duplicate notification after a wipe.
  }
}

// --- the service-worker digest ----------------------------------------------

/** Cache the scheduler writes and the SW's periodicsync handler reads.
 *  Deliberately outside the versioned page/asset caches: sw.src.js's
 *  activate() spares this name, so the digest survives a deploy. */
export const DIGEST_CACHE = "astralsync-digest";
/** Synthetic cache key — never fetched over the network. */
export const DIGEST_URL = "/__astralsync/digest.json";
/** The periodicsync tag sw.src.js listens for. */
export const DIGEST_SYNC_TAG = "astralsync-digest";

export interface NotificationDigest {
  /** ISO instant the digest was computed. */
  generatedAt: string;
  /** Upcoming (already filtered to the scan window) notifications. */
  notifications: TransitNotification[];
  /** Keys already shown — the SW appends as it fires. */
  fired: string[];
}

/** Notifications switched off (or permission withdrawn): drop the digest
 *  and the periodic check, so the service worker stops firing what an
 *  earlier open left behind. Best effort, browser only. */
export async function clearNotificationDigest(): Promise<void> {
  try {
    await caches.delete(DIGEST_CACHE);
  } catch {
    // Cache API blocked — there is no digest to fire from either.
  }
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    const sync = (
      reg as unknown as {
        periodicSync?: { unregister: (tag: string) => Promise<void> };
      } | undefined
    )?.periodicSync;
    await sync?.unregister(DIGEST_SYNC_TAG);
  } catch {
    // Periodic Background Sync is a progressive enhancement.
  }
}
