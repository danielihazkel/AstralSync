"use client";

import type { Placement } from "@astralsync/astro-core";
import { makeT } from "@/lib/i18n/translate";
import { loadLanguagePreference } from "@/lib/languageSettings";
import {
  DIGEST_DAYS,
  buildDailyDigests,
  deliveredDays,
  loadDigestSchedule,
  loadNotifySettings,
  nextDigestSchedule,
  notifiedProfileIds,
  saveDigestSchedule,
  type ProfileEvents,
} from "@/lib/notifications";
import { cancelNativeDigests, notifyPermission, scheduleNativeDigests } from "./notifyPlatform";

/**
 * Android: plan the morning summaries (lib/notifications.ts
 * buildDailyDigests) for the next two weeks and hand them to the system.
 * Called when the app opens, when it returns to the foreground, and when
 * the notification settings change; each run replaces the previous plan,
 * so a changed chart, hour or language takes effect at once.
 *
 * With notifications off or not permitted, the plan is cleared instead.
 */
export async function syncNativeDigests(): Promise<"scheduled" | "cleared" | "nothing"> {
  const settings = loadNotifySettings();
  if (!settings.enabled || (await notifyPermission()) !== "granted") {
    await cancelNativeDigests();
    return "cleared";
  }
  const res = await fetch("/api/profiles");
  if (!res.ok) return "nothing";
  const { profiles } = (await res.json()) as {
    profiles: Array<{
      id: number;
      displayName: string;
      isPrimary: boolean;
      placements: Placement[] | null;
    }>;
  };
  const ids = notifiedProfileIds(profiles, settings.profileIds);
  const wanted = profiles.filter((p) => ids.includes(p.id) && p.placements !== null);
  if (wanted.length === 0) {
    await cancelNativeDigests();
    return "cleared";
  }

  const [{ scanAspectEvents }, { upcomingEclipses }, { eclipseContacts, natalEclipsePoints }] =
    await Promise.all([
      import("@/lib/transitCalendarCore"),
      import("@astralsync/astro-core"),
      import("@/lib/eclipseContacts"),
    ]);
  const now = new Date();
  const to = new Date(now.getFullYear(), now.getMonth(), now.getDate() + DIGEST_DAYS);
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

  const previous = loadDigestSchedule();
  const digests = buildDailyDigests(
    perProfile,
    now,
    DIGEST_DAYS,
    settings.hour,
    makeT(loadLanguagePreference()),
    { delivered: deliveredDays(previous, now.getTime()) },
  );
  // Settings may have been switched off while the scan ran.
  if (!loadNotifySettings().enabled) {
    await cancelNativeDigests();
    return "cleared";
  }
  await scheduleNativeDigests(digests);
  saveDigestSchedule(nextDigestSchedule(previous, digests, now.getTime()));
  return "scheduled";
}
