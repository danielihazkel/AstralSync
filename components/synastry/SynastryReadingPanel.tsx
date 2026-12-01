"use client";

import { useEffect, useState } from "react";
import type { StoredSynastryReading } from "@/lib/synastry";
import Markdown from "@/components/Markdown";
import { useUiLanguage } from "@/components/useUiLanguage";
import { textDirection } from "@/lib/languageSettings";
import { useStreamedGeneration } from "@/components/useStreamedGeneration";
import DiscardReadingButton from "@/components/profile/DiscardReadingButton";
import profileStyles from "@/components/profile/profile.module.css";
import styles from "./synastry.module.css";
import { useRefreshView } from "@/components/view/useView";
import { useT } from "@/components/i18n/useT";
import { formatDate } from "@/lib/i18n/format";

/**
 * The AI synastry/composite reading at the bottom of the pair page —
 * ReadingPanel's shape with Forecast semantics: one cached slot per pair,
 * streamed on generation, discard to regenerate. A stale note appears when
 * either chart gained a version since the reading was generated.
 */
export default function SynastryReadingPanel({
  a,
  b,
  reading,
  stale,
  llmEnabled,
}: {
  a: number;
  b: number;
  reading: (Omit<StoredSynastryReading, "createdAt"> & {
    createdAt: Date | string;
  }) | null;
  stale: boolean;
  llmEnabled: boolean;
}) {
  const t = useT();
  const refreshView = useRefreshView();
  const [error, setError] = useState<string | null>(null);
  const { busy, streamText, generate: streamGenerate, reset } = useStreamedGeneration();
  const uiLang = useUiLanguage();

  // Once the stored reading arrives (post-refresh), drop the live preview so
  // a later discard doesn't resurrect stale text.
  useEffect(() => {
    if (reading) reset();
  }, [reading, reset]);

  async function generate() {
    setError(null);
    const result = await streamGenerate(
      `/api/synastry/reading?a=${a}&b=${b}&stream=1`,
      {},
    );
    if (result.ok || result.status === 409 || result.errorCode === "already_generated") {
      refreshView();
      return;
    }
    reset();
    setError(
      result.status === 502 || result.errorCode === "llm_unavailable"
        ? t("The language model isn't reachable right now — try again once it's running.")
        : result.status
          ? t("Could not generate the reading (HTTP {status}).", { status: result.status })
          : t("Could not generate the reading."),
    );
  }

  if (!llmEnabled && !reading) return null;

  return (
    <section aria-label={t("AI relationship reading")}>
      <h2 className={styles.sectionTitle}>{t("AI relationship reading")}</h2>
      {reading ? (
        <>
          <p className={profileStyles.readingSource}>
            {t("Generated once by {model} on {date} — stored for this pair.", {
              model: reading.modelName ?? t("a local model"),
              date: formatDate(t.lang, reading.createdAt, { dateStyle: "medium" }),
            })}
          </p>
          {stale && (
            <p className={profileStyles.staleNote}>
              {t(
                "One of these charts has changed since this reading was generated — discard and regenerate to reflect the current versions.",
              )}
            </p>
          )}
          <div className={profileStyles.readingBody} {...textDirection(reading.lang)}>
            <Markdown md={reading.bodyMd} />
          </div>
          <div className={profileStyles.actionRow}>
            <DiscardReadingButton
              endpoint={`/api/synastry/reading?a=${a}&b=${b}`}
            />
          </div>
        </>
      ) : (
        <>
          {streamText !== null && (
            <div
              className={profileStyles.readingBody}
              aria-live="polite"
              {...textDirection(uiLang)}
            >
              <Markdown md={streamText} />
            </div>
          )}
          <div className={profileStyles.actionRow}>
            <button onClick={generate} disabled={busy}>
              {busy ? t("Generating…") : t("Generate AI relationship reading")}
            </button>
            <span className={profileStyles.hint}>
              {" "}
              {t("Stored for this pair until you discard it.")}
            </span>
            {error && <p className={profileStyles.selectorError}>{error}</p>}
          </div>
        </>
      )}
    </section>
  );
}
