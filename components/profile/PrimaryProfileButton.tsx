"use client";

import { apiError } from "@/lib/connectivity";
import { useState } from "react";
import styles from "@/components/settings/settings.module.css";
import { useRefreshView } from "@/components/view/useView";
import { useT } from "@/components/i18n/useT";

/**
 * Toggle the "primary" flag — the one chart that leads the Today strip and
 * is preselected wherever a chart is picked (synastry, electional). Setting
 * it clears any other primary; a plain flag change, never a recompute.
 */
export default function PrimaryProfileButton({
  profileId,
  isPrimary,
}: {
  profileId: number;
  isPrimary: boolean;
}) {
  const t = useT();
  const refreshView = useRefreshView();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/profiles/${profileId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPrimary: !isPrimary }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setError(apiError(t, "update"));
      return;
    }
    refreshView();
  }

  return (
    <>
      <button className={styles.reset} onClick={() => void toggle()} disabled={busy}>
        {busy
          ? t("Saving…")
          : isPrimary
            ? t("Unset as my chart")
            : t("Set as my chart")}
      </button>
      {error && <span className={styles.note}> {error}</span>}
    </>
  );
}
