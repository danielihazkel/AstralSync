"use client";

import { useEffect, useState } from "react";
import {
  clearNotificationDigest,
  loadNotifySettings,
  notifiedProfileIds,
  saveNotifySettings,
  usesDefaultPick,
  type NotifySettings,
} from "@/lib/notifications";
import {
  notifyKind,
  notifyPermission,
  requestNotifyPermission,
  type NotifyKind,
  type NotifyPermission,
} from "@/components/pwa/notifyPlatform";
import { useT } from "@/components/i18n/useT";
import styles from "./settings.module.css";

const HOURS = Array.from({ length: 24 }, (_, h) => h);

/**
 * Settings → Notifications: opt in to local transit notifications
 * ("Mars squares your Sun tomorrow"). Purely local — no push server,
 * nothing leaves the device.
 *
 * In a browser the app scans the next day's transits whenever it is open
 * (plus periodic background checks where the browser supports them). In
 * the Android app it plans a morning summary for each of the next two
 * weeks and hands the plan to the system, so they arrive with the app
 * closed (components/pwa/nativeDigests.ts); the hour is the user's.
 */
export default function NotificationsPanel() {
  const t = useT();
  const [settings, setSettings] = useState<NotifySettings | null>(null);
  const [kind, setKind] = useState<NotifyKind>("web");
  const [permission, setPermission] = useState<NotifyPermission>("default");
  const [profiles, setProfiles] = useState<
    Array<{ id: number; displayName: string; isPrimary: boolean }>
  >([]);

  useEffect(() => {
    setSettings(loadNotifySettings());
    setKind(notifyKind());
    void notifyPermission().then(setPermission);
    fetch("/api/profiles")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (body: {
          profiles?: Array<{ id: number; displayName: string; isPrimary: boolean }>;
        } | null) => {
          if (body?.profiles) {
            setProfiles(
              body.profiles.map(({ id, displayName, isPrimary }) => ({
                id,
                displayName,
                isPrimary,
              })),
            );
          }
        },
      )
      .catch(() => {});
  }, []);

  // Saving also tells the scheduler (NOTIFY_SETTINGS_EVENT), which re-plans
  // or clears the Android schedule at once.
  function update(next: NotifySettings) {
    setSettings(next);
    saveNotifySettings(next);
  }

  async function toggleEnabled(enabled: boolean) {
    if (!settings) return;
    if (enabled && permission === "default") {
      const result = await requestNotifyPermission();
      setPermission(result);
      if (result !== "granted") return;
    }
    update({ ...settings, enabled });
    if (!enabled && kind === "web") void clearNotificationDigest();
  }

  function toggleProfile(id: number, on: boolean) {
    if (!settings) return;
    // Start from what the boxes show, not the stored list: with nothing
    // picked, the default chart is shown ticked, so ticking a second one
    // must keep it, and unticking it must actually drop it.
    const current = notifiedProfileIds(profiles, settings.profileIds);
    const ids = on
      ? [...new Set([...current, id])]
      : current.filter((p) => p !== id);
    update({ ...settings, profileIds: ids });
  }

  const shownIds = settings
    ? notifiedProfileIds(profiles, settings.profileIds)
    : [];
  // An empty pick means "the default chart", so the last ticked box can't
  // be unticked into silence — switching notifications off is the way.
  const lastTicked = shownIds.length === 1 ? shownIds[0] : null;

  if (settings === null) return null;

  if (permission === "unsupported") {
    return (
      <p className={styles.note}>
        {t("This browser doesn’t support notifications.")}
      </p>
    );
  }

  const native = kind === "native";
  const on = settings.enabled && permission === "granted";

  return (
    <div>
      <div className={styles.fields}>
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={on}
            onChange={(e) => void toggleEnabled(e.target.checked)}
            disabled={permission === "denied"}
          />{" "}
          {native
            ? t("Send me a morning summary of the day’s exact transits")
            : t("Notify me about exact transits in the next 24 hours")}
        </label>
        {native && on && (
          <label className={styles.check}>
            {t("Send it at")}{" "}
            <select
              value={settings.hour}
              onChange={(e) => update({ ...settings, hour: Number(e.target.value) })}
            >
              {HOURS.map((h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, "0")}:00
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {permission === "denied" && (
        <p className={styles.note}>
          {native
            ? t(
                "Notifications are switched off for AstralSync — allow them in the phone’s settings, then come back here.",
              )
            : t(
                "Notifications are blocked for this site — allow them in the browser settings, then come back here.",
              )}
        </p>
      )}
      {on && profiles.length > 0 && (
        <div className={styles.fields} role="group" aria-label={t("Charts to notify about")}>
          {profiles.map((p) => (
            <label key={p.id} className={styles.check}>
              <input
                type="checkbox"
                checked={shownIds.includes(p.id)}
                disabled={p.id === lastTicked}
                onChange={(e) => toggleProfile(p.id, e.target.checked)}
              />{" "}
              {p.displayName}
              {p.isPrimary && " ★"}
            </label>
          ))}
          {usesDefaultPick(profiles, settings.profileIds) && (
            <p className={styles.note}>
              {t(
                "No charts picked — the primary chart (or, with none marked, the first chart) is notified by default.",
              )}
            </p>
          )}
          {lastTicked !== null && !usesDefaultPick(profiles, settings.profileIds) && (
            <p className={styles.note}>
              {t(
                "At least one chart stays picked while notifications are on — to stop them, switch notifications off above.",
              )}
            </p>
          )}
        </div>
      )}
      <p className={styles.note}>
        {native
          ? t(
              "Planned on this phone: each time you open the app it schedules a summary for every day in the next two weeks that has an exact transit, and they arrive with the app closed. Nothing is sent anywhere, and the Moon’s fast transits are left out so the volume stays civil.",
            )
          : t(
              "Fully local: the app scans the coming day’s transits from its own engine when you open it (and periodically in the background where the browser allows). Nothing is sent anywhere, and the Moon’s fast transits are left out so the volume stays civil.",
            )}
      </p>
    </div>
  );
}
