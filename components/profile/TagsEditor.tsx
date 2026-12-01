"use client";

import { apiError } from "@/lib/connectivity";
import { useState } from "react";
import {
  MAX_TAGS,
  MAX_TAG_LENGTH,
  parseTagsInput,
} from "@/lib/journalMeta";
import settingsStyles from "@/components/settings/settings.module.css";
import listStyles from "@/components/profiles/ProfileList.module.css";
import { useRefreshView } from "@/components/view/useView";
import { useT } from "@/components/i18n/useT";

/**
 * The Details tab's tag editor: free-form, comma-separated tags on the
 * profile ("family", "clients", "class of '99") — installation metadata,
 * PATCHed without ever versioning the chart. The profile list filters by
 * them.
 */
export default function TagsEditor({
  profileId,
  tags,
}: {
  profileId: number;
  tags: string[];
}) {
  const t = useT();
  const refreshView = useRefreshView();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(tags.join(", "));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    const parsed = parseTagsInput(value);
    if (parsed.length > MAX_TAGS) {
      setError(t("At most {max} tags.", { max: MAX_TAGS }));
      return;
    }
    if (parsed.some((tag) => tag.length > MAX_TAG_LENGTH)) {
      setError(t("Tags are capped at {max} characters.", { max: MAX_TAG_LENGTH }));
      return;
    }
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/profiles/${profileId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tags: parsed }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setError(apiError(t, "save"));
      return;
    }
    setEditing(false);
    refreshView();
  }

  if (!editing) {
    return (
      <p>
        {tags.length === 0 ? (
          <span className={settingsStyles.note}>{t("No tags.")} </span>
        ) : (
          <span className={listStyles.chips} style={{ display: "inline-flex" }}>
            {tags.map((tag) => (
              <span key={tag} className={listStyles.tagBadge}>
                #{tag}
              </span>
            ))}{" "}
          </span>
        )}
        <button
          className={settingsStyles.reset}
          onClick={() => {
            setValue(tags.join(", "));
            setEditing(true);
          }}
        >
          {tags.length === 0 ? t("Add tags") : t("Edit tags")}
        </button>
      </p>
    );
  }

  return (
    <div>
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={t("family, clients, book club…")}
        aria-label={t("Tags, comma-separated")}
        style={{ minWidth: "16rem" }}
      />{" "}
      <button className={settingsStyles.reset} onClick={() => void save()} disabled={busy}>
        {busy ? t("Saving…") : t("Save")}
      </button>{" "}
      <button
        className={settingsStyles.reset}
        onClick={() => setEditing(false)}
        disabled={busy}
      >
        {t("Cancel")}
      </button>
      {error && (
        <p className={settingsStyles.note} role="alert">
          {error}
        </p>
      )}
      <p className={settingsStyles.note}>
        {t(
          "Comma-separated; tags are lowercased and deduplicated. The profile list grows filter chips for them.",
        )}
      </p>
    </div>
  );
}
