"use client";

import { useEffect, useState } from "react";
import type { NodeVariant } from "@astralsync/astro-core";
import { loadChartSettings } from "@/lib/chartSettings";
import type { ReadingSlot, ResolvedReading } from "@/lib/content";
import type { AstroView } from "@/lib/view-types";
import Markdown from "@/components/Markdown";
import { useUiLanguage } from "@/components/useUiLanguage";
import { textDirection } from "@/lib/languageSettings";
import { useStreamedGeneration } from "@/components/useStreamedGeneration";
import ChatPanel from "./ChatPanel";
import DiscardReadingButton from "./DiscardReadingButton";
import { ELEMENTS, MODALITIES } from "@/lib/dominance";
import OnThisPage from "@/components/OnThisPage";
import styles from "./profile.module.css";
import { useRefreshView } from "@/components/view/useView";
import { useT } from "@/components/i18n/useT";
import type { TFunction } from "@/lib/i18n/translate";

function cap(s: string): string {
  return s[0].toUpperCase() + s.slice(1);
}

/** "Fire and Water" — the locale's own list conjunction in Hebrew. */
function joinAnd(t: TFunction, items: string[]): string {
  if (t.lang === "en") return items.join(" and ");
  return new Intl.ListFormat("he", { type: "conjunction" }).format(items);
}

function dateOnly(value: Date | string): string {
  return new Date(value).toISOString().slice(0, 10);
}

/** Group heading per slot; null renders ungrouped (synthesis stands alone). */
const SLOT_GROUP: Record<ReadingSlot, string | null> = {
  sun: "Placements",
  moon: "Placements",
  ascendant: "Placements",
  mc: "Placements",
  mercury: "Placements",
  venus: "Placements",
  mars: "Placements",
  jupiter: "Placements",
  saturn: "Placements",
  uranus: "Generational backdrop",
  neptune: "Generational backdrop",
  pluto: "Generational backdrop",
  element: "Chart balance",
  modality: "Chart balance",
  chart_pattern: "Chart patterns",
  aspect: "Key aspects",
  angle: "Angles",
  retrograde: "Retrogrades",
  dignity: "Dignities",
  condition: "Planetary condition",
  decan: "Degrees & stars",
  star: "Degrees & stars",
  nakshatra: "Nakshatras",
  house: "Houses",
  point: "Points",
  life_path: "Numerology",
  destiny: "Numerology",
  soul_urge: "Numerology",
  synthesis: null,
};

/**
 * The Reading tab: template-resolved interpretation sections (rendered live
 * from the content library) plus the stored LLM synthesis, if any. The
 * generate button only appears when an AI provider is configured (Settings).
 */
export default function ReadingPanel({
  reading,
  llmReading,
  profileId,
  version,
  isSolarChart,
  llmEnabled,
}: {
  reading: ResolvedReading;
  llmReading: AstroView["llmReading"];
  profileId: number;
  version: number;
  isSolarChart: boolean;
  llmEnabled: boolean;
}) {
  const t = useT();
  const refreshView = useRefreshView();
  const [error, setError] = useState<string | null>(null);
  const { busy, streamText, generate: streamGenerate, reset } = useStreamedGeneration();
  const uiLang = useUiLanguage();

  // Node sections come in both variants when mean and true disagree on the
  // sign; show the one matching the wheel pref (loaded post-mount, like
  // ChartWheel — the panel remounts on every tab switch, so this stays
  // fresh without an event channel).
  const [nodeVariant, setNodeVariant] = useState<NodeVariant>("true");
  useEffect(() => {
    setNodeVariant(loadChartSettings().nodeVariant);
  }, []);
  const sections = reading.sections.filter(
    (s) => !s.nodeVariant || s.nodeVariant === nodeVariant,
  );

  // Once the stored reading arrives (post-refresh), drop the live preview so
  // a later discard doesn't resurrect stale text.
  useEffect(() => {
    if (llmReading) reset();
  }, [llmReading, reset]);

  async function generate() {
    setError(null);
    const result = await streamGenerate(
      `/api/profiles/${profileId}/reading?stream=1`,
      { version },
    );
    if (result.ok || result.status === 409 || result.errorCode === "already_generated") {
      // 409 ⇒ generated concurrently or hook toggled — refresh shows reality.
      refreshView();
      return;
    }
    reset();
    setError(
      result.status === 502 || result.errorCode === "llm_unavailable"
        ? t(
            "The language model isn't reachable right now. Your chart and readings are unaffected — try again once it's running.",
          )
        : result.status
          ? t("Could not generate the reading (HTTP {status}).", { status: result.status })
          : t("Could not generate the reading."),
    );
  }

  const { dominance, modality } = reading;
  // The group headings double as anchors; a group that recurs further down
  // keeps its id on the first heading only.
  const groupIds = new Map<string, number>();
  sections.forEach((section, i) => {
    const group = SLOT_GROUP[section.slot];
    if (group !== null && !groupIds.has(group)) groupIds.set(group, i);
  });
  const groupId = (group: string) =>
    `reading-${group.toLowerCase().replace(/[^a-z]+/g, "-")}`;

  return (
    <div className={styles.reading}>
      {reading.stale && (
        <p className={styles.staleNote}>
          {reading.snapshotContentVersion === "0"
            ? t(
                "This chart version was computed before the interpretation library existed; the readings below use the current library.",
              )
            : t(
                "This chart version was computed under content library v{then}; the readings below use the current library (v{now}).",
                { then: reading.snapshotContentVersion, now: reading.contentVersion },
              )}
        </p>
      )}

      {isSolarChart && (
        <p className={styles.staleNote}>
          {t(
            "Birth time unknown — this is a solar chart, so there is no rising sign reading and no house placements.",
          )}
        </p>
      )}

      <div className={styles.chipRow} aria-label={t("Element distribution")}>
        {ELEMENTS.map((e) => (
          <span
            key={e}
            className={e === dominance.dominant ? styles.chipActive : styles.chip}
          >
            {t(cap(e))} {dominance.counts[e]}
          </span>
        ))}
        {dominance.tied.length > 1 && (
          <span className={styles.hint}>
            {t("{tied} are tied — {leader} leads via your Sun, Moon, or element order.", {
              tied: joinAnd(t, dominance.tied.map((e) => t(cap(e)))),
              leader: t(cap(dominance.dominant)),
            })}
          </span>
        )}
      </div>

      <div className={styles.chipRow} aria-label={t("Modality distribution")}>
        {MODALITIES.map((m) => (
          <span
            key={m}
            className={m === modality.dominant ? styles.chipActive : styles.chip}
          >
            {t(cap(m))} {modality.counts[m]}
          </span>
        ))}
        {modality.tied.length > 1 && (
          <span className={styles.hint}>
            {t("{tied} are tied — {leader} leads via your Sun, Moon, or modality order.", {
              tied: joinAnd(t, modality.tied.map((m) => t(cap(m)))),
              leader: t(cap(modality.dominant)),
            })}
          </span>
        )}
      </div>

      <OnThisPage
        sections={[...groupIds.keys()].map((g) => ({ id: groupId(g), label: t(g) }))}
      />

      {sections.map((section, i) => {
        const group = SLOT_GROUP[section.slot];
        const prevGroup = i > 0 ? SLOT_GROUP[sections[i - 1].slot] : null;
        // Index-qualified key: the same entry can legitimately repeat (two
        // stelliums both resolve chart_pattern/stellium).
        return (
          <div key={`${section.key ?? section.slot}-${i}`} className={styles.reading}>
            {group !== null && group !== prevGroup && (
              <h2
                className={styles.readingGroup}
                id={groupIds.get(group) === i ? groupId(group) : undefined}
              >
                {t(group)}
              </h2>
            )}
            <section
              className={styles.readingSection}
              aria-label={section.title}
            >
              <h3 className={styles.sectionTitle} dir="auto">
                {section.title}
              </h3>
              <p className={styles.readingSource} dir="auto">
                {section.source}
              </p>
              <div className={styles.readingBody}>
                <Markdown md={section.bodyMd} />
              </div>
            </section>
          </div>
        );
      })}

      {llmReading ? (
        <section className={styles.readingSection} aria-label={t("AI synthesis")}>
          <h3 className={styles.sectionTitle}>{t("AI synthesis")}</h3>
          <p className={styles.readingSource}>
            {t("Generated once by {model} on {date} — stored with this snapshot.", {
              model: llmReading.modelName ?? t("a local model"),
              date: dateOnly(llmReading.createdAt),
            })}
          </p>
          <div className={styles.readingBody} {...textDirection(llmReading.lang)}>
            <Markdown md={llmReading.bodyMd} />
          </div>
          <div className={styles.actionRow}>
            <DiscardReadingButton
              endpoint={`/api/profiles/${profileId}/reading?version=${version}`}
            />
          </div>
          {llmEnabled && <ChatPanel profileId={profileId} />}
        </section>
      ) : (
        <>
          {streamText !== null && (
            <section
              className={styles.readingSection}
              aria-label={t("AI synthesis (generating)")}
            >
              <h3 className={styles.sectionTitle}>{t("AI synthesis")}</h3>
              <p className={styles.readingSource}>
                {busy ? t("Generating…") : t("Finishing up…")}
              </p>
              <div
                className={styles.readingBody}
                aria-live="polite"
                {...textDirection(uiLang)}
              >
                <Markdown md={streamText} />
              </div>
            </section>
          )}
          {llmEnabled && (
            <div className={styles.actionRow}>
              <button onClick={generate} disabled={busy}>
                {busy ? t("Generating…") : t("Generate AI reading")}
              </button>
              <span className={styles.hint}>
                {" "}
                {t("Runs once for this chart version and is stored permanently.")}
              </span>
              {error && <p className={styles.selectorError}>{error}</p>}
            </div>
          )}
        </>
      )}
    </div>
  );
}
