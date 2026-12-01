"use client";

import type { DailyDigest } from "@/lib/notifications";
import { isNativeApp } from "@/lib/native/astralNative";

/**
 * The two ways this app can notify, behind one face.
 *
 *  - **web**: the Notification API — only while the page or its service
 *    worker runs (components/pwa/NotificationScheduler.tsx).
 *  - **native** (the Android app): the system's own scheduler through
 *    `@capacitor/local-notifications`. An Android WebView has no
 *    Notification API at all, so without this the Settings panel said
 *    "this browser doesn't support notifications" and nothing ever fired.
 *
 * The plugin is imported lazily: the web build never loads it.
 */

export type NotifyKind = "native" | "web" | "unsupported";
export type NotifyPermission = "default" | "granted" | "denied" | "unsupported";

export function notifyKind(): NotifyKind {
  if (isNativeApp()) return "native";
  return typeof Notification === "undefined" ? "unsupported" : "web";
}

const plugin = async () => (await import("@capacitor/local-notifications")).LocalNotifications;

function fromNative(state: string): NotifyPermission {
  if (state === "granted") return "granted";
  if (state === "denied") return "denied";
  return "default";
}

export async function notifyPermission(): Promise<NotifyPermission> {
  const kind = notifyKind();
  if (kind === "unsupported") return "unsupported";
  if (kind === "web") return Notification.permission as NotifyPermission;
  try {
    return fromNative((await (await plugin()).checkPermissions()).display);
  } catch {
    return "unsupported";
  }
}

/** Ask the user. Call only from a deliberate action (the Settings switch). */
export async function requestNotifyPermission(): Promise<NotifyPermission> {
  const kind = notifyKind();
  if (kind === "unsupported") return "unsupported";
  if (kind === "web") return (await Notification.requestPermission()) as NotifyPermission;
  try {
    return fromNative((await (await plugin()).requestPermissions()).display);
  } catch {
    return "unsupported";
  }
}

/** Android: drop everything the app has scheduled. */
export async function cancelNativeDigests(): Promise<void> {
  const LocalNotifications = await plugin();
  const { notifications } = await LocalNotifications.getPending();
  if (notifications.length > 0) {
    await LocalNotifications.cancel({ notifications: notifications.map((n) => ({ id: n.id })) });
  }
}

/** Android: replace the schedule with `digests`. The app schedules nothing
 *  else, so "replace" is cancel-all-then-schedule. */
export async function scheduleNativeDigests(digests: readonly DailyDigest[]): Promise<void> {
  const LocalNotifications = await plugin();
  await cancelNativeDigests();
  if (digests.length === 0) return;
  await LocalNotifications.schedule({
    notifications: digests.map((d) => ({
      id: d.id,
      title: d.title,
      body: d.body,
      // The expanded notification shows every line.
      largeBody: d.body,
      schedule: { at: d.at, allowWhileIdle: true },
      extra: { href: d.href },
    })),
  });
}

/** Android: run `onTap(href)` when a summary is tapped. Returns the
 *  unsubscribe function. */
export async function onNativeDigestTap(onTap: (href: string) => void): Promise<() => void> {
  const LocalNotifications = await plugin();
  const handle = await LocalNotifications.addListener(
    "localNotificationActionPerformed",
    (action) => {
      const href = (action.notification.extra as { href?: unknown } | undefined)?.href;
      if (typeof href === "string" && href.startsWith("/")) onTap(href);
    },
  );
  return () => void handle.remove();
}
