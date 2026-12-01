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
import { useT } from "@/components/i18n/useT";
import styles from "./settings.module.css";

type Permission = "default" | "granted" | "denied" | "unsupported";

/**
 * Settings → Notifications: opt in to local transit notifications
 * ("Mars squares your Sun tomorrow"). Purely local — the app scans the next
 * day's transits whenever it is open (plus periodic background checks where
 * the browser supports them); no push server, nothing leaves the device.
 */
export default function NotificationsPanel() {
  const t = useT();
  const [settings, setSettings] = useState<NotifySettings | null>(null);
  const [permission, setPermission] = useState<Permission>("default");
  const [profiles, setProfiles] = useState<
    Array<{ id: number; displayName: string; isPrimary: boolean }>
  >([]);

  useEffect(() => {
    setSettings(loadNotifySettings());
    setPermission(
      typeof Notification === "undefined"
        ? "unsupported"
        : (Notification.permission as Permission),
    );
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

  function update(next: NotifySettings) {
    setSettings(next);
    saveNotifySettings(next);
  }

  async function toggleEnabled(enabled: boolean) {
    if (!settings) return;
    if (enabled && permission === "default") {
      const result = await Notification.requestPermission();
      setPermission(result as Permission);
      if (result !== "granted") return;
    }
    update({ ...settings, enabled });
    if (!enabled) void clearNotificationDigest();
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

  return (
    <div>
      <div className={styles.fields}>
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={settings.enabled && permission === "granted"}
            onChange={(e) => void toggleEnabled(e.target.checked)}
            disabled={permission === "denied"}
          />{" "}
          {t("Notify me about exact transits in the next 24 hours")}
        </label>
      </div>
      {permission === "denied" && (
        <p className={styles.note}>
          {t(
            "Notifications are blocked for this site — allow them in the browser settings, then come back here.",
          )}
        </p>
      )}
      {settings.enabled && permission === "granted" && profiles.length > 0 && (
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
        {t(
          "Fully local: the app scans the coming day’s transits from its own engine when you open it (and periodically in the background where the browser allows). Nothing is sent anywhere, and the Moon’s fast transits are left out so the volume stays civil.",
        )}
      </p>
    </div>
  );
}
