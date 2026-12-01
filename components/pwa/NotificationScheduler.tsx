"use client";

import { useEffect } from "react";
import type { Placement } from "@astralsync/astro-core";
import { makeT } from "@/lib/i18n/translate";
import { loadLanguagePreference } from "@/lib/languageSettings";
import { isNativeApp } from "@/lib/native/astralNative";
import { syncNativeDigests } from "./nativeDigests";
import {
  DIGEST_CACHE,
  DIGEST_SYNC_TAG,
  DIGEST_URL,
  NOTIFY_SETTINGS_EVENT,
  alreadyFired,
  buildNotifications,
  clearNotificationDigest,
  loadFiredKeys,
  loadNotifySettings,
  mergeFiredKeys,
  notifiedProfileIds,
  saveFiredKeys,
  type NotificationDigest,
  type ProfileEvents,
} from "@/lib/notifications";

/** Scan window: a day ahead, plus slack so "tomorrow, same time" hits. */
const WINDOW_HOURS = 26;
/** Per-open cap — a returning user should never face a notification wall. */
const MAX_PER_OPEN = 5;

/** Android: let the first screen settle before scanning two weeks. */
const NATIVE_START_DELAY_MS = 6_000;
/** Android: re-plan on return to the foreground at most this often. */
const NATIVE_RESYNC_MS = 3 * 3_600_000;

/**
 * Android app: hand the system a two-week plan of morning summaries
 * (nativeDigests.ts) — when the app opens, when the notification settings
 * change, and when it comes back to the foreground after a few hours.
 */
function useNativeDigests(): void {
  useEffect(() => {
    if (!isNativeApp()) return;
    let stopped = false;
    let lastRun = 0;
    const run = () => {
      lastRun = Date.now();
      syncNativeDigests().catch((e) => console.error("Planning notifications failed", e));
    };
    const first = setTimeout(run, NATIVE_START_DELAY_MS);
    window.addEventListener(NOTIFY_SETTINGS_EVENT, run);
    let removeResume: (() => void) | null = null;
    void import("@capacitor/app").then(async ({ App }) => {
      const handle = await App.addListener("resume", () => {
        if (Date.now() - lastRun > NATIVE_RESYNC_MS) run();
      });
      if (stopped) void handle.remove();
      else removeResume = () => void handle.remove();
    });
    return () => {
      stopped = true;
      clearTimeout(first);
      window.removeEventListener(NOTIFY_SETTINGS_EVENT, run);
      removeResume?.();
    };
  }, []);
}

/**
 * Local transit notifications, no push server: whenever the app opens (and
 * the user has opted in and granted permission), scan the next day's exact
 * transits for the opted-in profiles, fire notifications for new hits, and
 * leave a digest in the Cache API for the service worker's periodicsync
 * handler to check while the app is closed (where supported). Renders
 * nothing; every failure path is silent — notifications are best-effort.
 *
 * That is the browser's way. The Android app has no Notification API in
 * its WebView and schedules through the system instead (useNativeDigests).
 */
export function NotificationScheduler() {
  useNativeDigests();
  useEffect(() => {
    if (isNativeApp()) return;
    const settings = loadNotifySettings();
    if (
      !settings.enabled ||
      typeof Notification === "undefined" ||
      Notification.permission !== "granted"
    ) {
      // Whatever an earlier open left for the worker must stop firing too.
      void clearNotificationDigest();
      return;
    }
    let cancelled = false;
    // Settings can switch off while the scan runs (Settings is a tab away):
    // re-read before every side effect so a late scan never re-arms what the
    // switch just cleared.
    const live = () => !cancelled && loadNotifySettings().enabled;
    (async () => {
      try {
        const res = await fetch("/api/profiles");
        if (!res.ok) return;
        const { profiles } = (await res.json()) as {
          profiles: Array<{
            id: number;
            displayName: string;
            isPrimary: boolean;
            placements: Placement[] | null;
          }>;
        };
        // Empty selection = the primary chart, or the oldest when none is.
        const ids = notifiedProfileIds(profiles, settings.profileIds);
        const wanted = profiles.filter(
          (p) => ids.includes(p.id) && p.placements !== null,
        );
        if (wanted.length === 0) return;

        const [{ scanAspectEvents }, { upcomingEclipses }, { eclipseContacts, natalEclipsePoints }] =
          await Promise.all([
            import("@/lib/transitCalendarCore"),
            import("@astralsync/astro-core"),
            import("@/lib/eclipseContacts"),
          ]);
        const now = new Date();
        const to = new Date(now.getTime() + WINDOW_HOURS * 3_600_000);
        const eclipses = upcomingEclipses(now, 2);
        const perProfile: ProfileEvents[] = wanted.map((p) => {
          const points = natalEclipsePoints({ placements: p.placements! });
          return {
            profileId: p.id,
            displayName: p.displayName,
            events: scanAspectEvents(p.placements!, now, to),
            eclipses: eclipses
              .map((eclipse) => ({ eclipse, contacts: eclipseContacts(eclipse.longitude, points) }))
              .filter((x) => x.contacts.length > 0),
          };
        });
        // Worded in the interface language at scan time; the worker fires
        // the stored text as it is.
        const notifications = buildNotifications(
          perProfile,
          now,
          WINDOW_HOURS,
          makeT(loadLanguagePreference()),
        );
        if (!live()) return;

        // Keys the worker fired while the app was closed live only in the
        // digest — fold them in before deciding what is fresh.
        let fired = loadFiredKeys(now.getTime());
        try {
          const previous = await (await caches.open(DIGEST_CACHE)).match(DIGEST_URL);
          if (previous) {
            const body = (await previous.json()) as Partial<NotificationDigest>;
            fired = mergeFiredKeys(fired, body.fired, now.getTime());
          }
        } catch {
          // No readable digest — the ledger alone decides.
        }
        const firedKeys = Object.keys(fired);
        const fresh = notifications.filter((n) => !alreadyFired(n.key, firedKeys));
        // `ready` never rejects and never resolves when no worker is
        // registered (dev) — race a timeout instead of hanging.
        const reg =
          "serviceWorker" in navigator
            ? await Promise.race([
                navigator.serviceWorker.ready,
                new Promise<null>((r) => setTimeout(() => r(null), 3000)),
              ]).catch(() => null)
            : null;
        if (!live()) return;
        for (const n of fresh.slice(0, MAX_PER_OPEN)) {
          try {
            if (reg) {
              await reg.showNotification(n.title, {
                body: n.body,
                tag: n.key,
                icon: "/icon.svg",
              });
            } else {
              new Notification(n.title, { body: n.body, tag: n.key });
            }
            fired[n.key] = now.getTime();
          } catch {
            // A single failed notification never blocks the rest.
          }
        }
        saveFiredKeys(fired);
        if (!live()) return;

        // Leave the digest for the SW's periodicsync handler.
        try {
          const digest: NotificationDigest = {
            generatedAt: now.toISOString(),
            notifications,
            fired: Object.keys(fired),
          };
          const cache = await caches.open(DIGEST_CACHE);
          await cache.put(
            DIGEST_URL,
            new Response(JSON.stringify(digest), {
              headers: { "Content-Type": "application/json" },
            }),
          );
        } catch {
          // Cache API blocked — on-open notifications still worked.
        }
        try {
          const sync = (
            reg as unknown as {
              periodicSync?: {
                register: (tag: string, opts: { minInterval: number }) => Promise<void>;
              };
            } | null
          )?.periodicSync;
          await sync?.register(DIGEST_SYNC_TAG, {
            minInterval: 6 * 3_600_000,
          });
        } catch {
          // Periodic Background Sync is a progressive enhancement.
        }
        // Switched off between the last check and these writes: undo them.
        if (!loadNotifySettings().enabled) await clearNotificationDigest();
      } catch {
        // Offline or the server is down — nothing to notify about.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return null;
}
