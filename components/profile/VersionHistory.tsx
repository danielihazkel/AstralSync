"use client";

import Link from "next/link";
import type { HouseSystem } from "@astralsync/astro-core";
import { HOUSE_SYSTEM_NAMES } from "@/components/format";
import { useT } from "@/components/i18n/useT";
import { formatDate } from "@/lib/i18n/format";
import type { SnapshotVersionInfo } from "./DetailsPanel";
import styles from "./profile.module.css";

/** Minimal version switcher: every snapshot version stays readable forever
 *  (write-once rule) via `?version=N`. Each row carries the change note
 *  derived when the version was created (lib/snapshotNote.ts). */
export default function VersionHistory({
  profileId,
  versions,
  currentVersion,
}: {
  profileId: number;
  versions: SnapshotVersionInfo[];
  currentVersion: number;
}) {
  const t = useT();
  const latest = versions[0]?.version;
  return (
    <div>
      <h3 className={styles.sectionTitle}>{t("Version history")}</h3>
      <ul className={styles.versionList}>
        {versions.map((v) => (
          <li key={v.version} className={styles.versionRow}>
            {v.version === currentVersion ? (
              <strong>v{v.version}</strong>
            ) : (
              <Link
                href={
                  v.version === latest
                    ? `/profile?id=${profileId}`
                    : `/profile?id=${profileId}&version=${v.version}`
                }
              >
                v{v.version}
              </Link>
            )}{" "}
            <span className={styles.versionMeta}>
              {formatDate(t.lang, v.createdAt, {
                year: "numeric",
                month: "short",
                day: "numeric",
              })}
              {" · "}
              {v.isSolarChart
                ? t("solar chart")
                : t(HOUSE_SYSTEM_NAMES[v.houseSystem as HouseSystem])}
              {v.version === latest && ` · ${t("current")}`}
            </span>
            {(v.note || v.version === 1) && (
              <span className={styles.versionNote}>
                {v.note ?? t("Created")}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
