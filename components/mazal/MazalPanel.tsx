"use client";

import { useEffect, useState } from "react";
import type { Sign } from "@astralsync/astro-core";
import type { ResolvedHebrewReading } from "@/lib/hebrewReading";
import type { HebrewView } from "@/lib/view-types";
import { toStoredHebrewGematria, toStoredMazal } from "@/lib/view-types";
import Markdown from "@/components/Markdown";
import { useUiLanguage } from "@/components/useUiLanguage";
import { textDirection } from "@/lib/languageSettings";
import { useStreamedGeneration } from "@/components/useStreamedGeneration";
import DiscardReadingButton from "@/components/profile/DiscardReadingButton";
import { PLANET_GLYPH_CHARS, SIGN_GLYPH_CHARS } from "@/components/chart/glyphs";
import { buildMazalSummary, hebrewBirthdayIcsEvents } from "./mazalSummary";
import { buildIcs } from "@/lib/ics";
import { downloadIcs } from "@/components/downloadIcs";
import styles from "./mazal.module.css";
import { useRefreshView } from "@/components/view/useView";
import { useT } from "@/components/i18n/useT";
import { formatDate } from "@/lib/i18n/format";

function dateOnly(value: Date | string): string {
  return new Date(value).toISOString().slice(0, 10);
}

/**
 * The Mazal tab: an English-chrome summary card over the stored Hebrew
 * snapshot, then the Hebrew reading sections rendered RTL, then the stored
 * AI synthesis (or its once-only generate button — same UX contract as the
 * Reading tab). `hebrew` is null only for historical versions computed
 * before the feature — the latest version is lazily backfilled on view.
 */
/** The next Hebrew birthday, computed server-side (hebrew-core). */
export interface HebrewBirthday {
  civil: { year: number; month: number; day: number };
  /** The Hebrew date it falls on, rendered in Hebrew letters. */
  hebrew: string;
  /** The age it completes. */
  age: number;
}

export default function MazalPanel({
  hebrew,
  reading,
  hebrewBirthday = null,
  hebrewBirthdays = [],
  displayName = "",
  profileId,
  version,
  llmEnabled,
}: {
  hebrew: HebrewView | null;
  reading: ResolvedHebrewReading | null;
  hebrewBirthday?: HebrewBirthday | null;
  /** The next several Hebrew birthdays, for the calendar export. */
  hebrewBirthdays?: HebrewBirthday[];
  displayName?: string;
  profileId: number;
  version: number;
  llmEnabled: boolean;
}) {
  const t = useT();
  const refreshView = useRefreshView();
  const [genError, setGenError] = useState<string | null>(null);
  const { busy, streamText, generate: streamGenerate, reset } = useStreamedGeneration();
  const uiLang = useUiLanguage();
  const llmReading = hebrew?.llmReading ?? null;

  // Once the stored reading arrives (post-refresh), drop the live preview so
  // a later discard doesn't resurrect stale text.
  useEffect(() => {
    if (llmReading) reset();
  }, [llmReading, reset]);

  async function generate() {
    setGenError(null);
    const result = await streamGenerate(
      `/api/profiles/${profileId}/hebrew-reading?stream=1`,
      { version },
    );
    if (result.ok || result.status === 409 || result.errorCode === "already_generated") {
      // 409 ⇒ generated concurrently or hook toggled — refresh shows reality.
      refreshView();
      return;
    }
    reset();
    setGenError(
      result.status === 502 || result.errorCode === "llm_unavailable"
        ? t(
            "The language model isn't reachable right now. Your chart and readings are unaffected — try again once it's running.",
          )
        : result.status
          ? t("Could not generate the reading (HTTP {status}).", { status: result.status })
          : t("Could not generate the reading."),
    );
  }
  if (hebrew === null || reading === null) {
    return (
      <p className={styles.notice}>
        {t(
          "The Hebrew chart was not computed for this snapshot version — it predates the Mazal feature. The current version has one; older versions stay exactly as they were computed.",
        )}
      </p>
    );
  }

  const mazal = toStoredMazal(hebrew);
  const gematria = toStoredHebrewGematria(hebrew);
  const summary = buildMazalSummary(mazal, gematria, t.lang);
  const [daytimeBefore, daytimeAfter] = t("(daytime would have been {date})").split("{date}");

  // Unicode glyphs with the text-presentation selector, same as the wheel.
  const signGlyph = SIGN_GLYPH_CHARS[summary.sign as Sign] ?? "";

  return (
    <div className={styles.panel}>
      <section className={styles.summaryCard} aria-label={t("Mazal summary")}>
        <dl className={styles.summaryGrid}>
          <dt>{t("Hebrew date")}</dt>
          <dd>
            <span className={styles.hebrewDate} lang="he">
              {summary.dateDisplay}
            </span>
            {summary.afterSunset && (
              <span className={styles.muted}>
                {t("born after sunset — the Hebrew day had already begun")}
                {summary.alternateDate && (
                  <>
                    {" "}
                    {daytimeBefore}
                    <span lang="he">{summary.alternateDate}</span>
                    {daytimeAfter}
                  </>
                )}
              </span>
            )}
          </dd>

          {hebrewBirthday && (
            <>
              <dt>{t("Hebrew birthday")}</dt>
              <dd>
                <span className={styles.hebrewDate} lang="he">
                  {hebrewBirthday.hebrew}
                </span>
                <span className={styles.muted}>
                  {t("next on {date} — turning {age}", {
                    date: formatDate(
                      t.lang,
                      new Date(
                        hebrewBirthday.civil.year,
                        hebrewBirthday.civil.month - 1,
                        hebrewBirthday.civil.day,
                      ),
                      {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      },
                    ),
                    age: hebrewBirthday.age,
                  })}
                </span>
                {hebrewBirthdays.length > 0 && (
                  <button
                    type="button"
                    className={styles.icsButton}
                    onClick={() =>
                      downloadIcs(
                        buildIcs(
                          hebrewBirthdayIcsEvents(hebrewBirthdays, profileId, displayName, t.lang),
                          { calName: t("{name} — Hebrew birthdays", { name: displayName }) },
                        ),
                        `${displayName} hebrew birthdays`,
                      )
                    }
                  >
                    {t.n(
                      hebrewBirthdays.length,
                      "Export the next {count} (.ics)",
                      "Export the next {count} (.ics)",
                    )}
                  </button>
                )}
              </dd>
            </>
          )}

          <dt>{t("Month mazal")}</dt>
          <dd>
            <span className={styles.glyph} aria-hidden="true">
              {signGlyph + "︎"}
            </span>
            {summary.monthLabel}
          </dd>

          <dt>{t("Day planet")}</dt>
          <dd>
            <span className={styles.glyph} aria-hidden="true">
              {PLANET_GLYPH_CHARS[summary.dayPlanet] + "︎"}
            </span>
            {summary.dayPlanetLabel}
          </dd>

          <dt>{t("Hour planet")}</dt>
          <dd>
            {summary.hourPlanet !== null && summary.hourLabel !== null ? (
              <>
                <span className={styles.glyph} aria-hidden="true">
                  {PLANET_GLYPH_CHARS[summary.hourPlanet] + "︎"}
                </span>
                {summary.hourLabel}
              </>
            ) : (
              <span className={styles.muted}>
                {t("not computed — see the notes below")}
              </span>
            )}
          </dd>

          <dt>{t("Sefer Yetzirah")}</dt>
          <dd>
            <span className={styles.hebrewDate} lang="he" aria-hidden="true">
              {mazal.seferYetzirah.letter}
            </span>
            {summary.seferLabel}
          </dd>

          <dt>{t("Date number")}</dt>
          <dd>
            {summary.dateGematria.value}
            {summary.dateGematria.isMaster && (
              <span className={styles.masterBadge}>{t("master number")}</span>
            )}
          </dd>
        </dl>
      </section>

      {summary.chips.length > 0 && (
        <div className={styles.chipRow} aria-label={t("Uncertainty notes")}>
          {summary.chips.map((u) => (
            // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- focusable on purpose: keyboard users need focus to reach the title tooltip
            <span key={u.field} className={styles.chip} title={t(u.reason)} tabIndex={0}>
              {t(u.field.replace(/_/g, " "))}
            </span>
          ))}
        </div>
      )}

      {reading.stale && (
        <p className={styles.notice}>
          {reading.snapshotContentVersion === "0"
            ? t(
                "This snapshot predates the Hebrew content library; the sections below use the current library.",
              )
            : t(
                "This snapshot was computed under content library v{then}; the sections below use the current library (v{now}).",
                { then: reading.snapshotContentVersion, now: reading.contentVersion },
              )}
        </p>
      )}

      {reading.sections.map((section) => (
        <section
          key={section.slot}
          className={styles.hebrewSection}
          lang="he"
          dir={reading.dir}
          aria-label={section.title}
        >
          <h3 className={styles.hebrewTitle}>{section.title}</h3>
          <p className={styles.hebrewSource}>{section.source}</p>
          <div className={styles.hebrewBody}>
            <Markdown md={section.bodyMd} />
          </div>
        </section>
      ))}

      {hebrew.llmReading ? (
        <section className={styles.hebrewSection} aria-label={t("AI synthesis")}>
          <h3 className={styles.hebrewTitle}>{t("AI synthesis")}</h3>
          <p className={styles.hebrewSource}>
            {t("Generated once by {model} on {date} — stored with this snapshot.", {
              model: hebrew.llmReading.modelName ?? t("a local model"),
              date: dateOnly(hebrew.llmReading.createdAt),
            })}
          </p>
          {/* Stored readings are never regenerated: ones from before the
              English-prompt switch are Hebrew text stored as "en", so the
              body itself also decides. */}
          <div
            className={styles.hebrewBody}
            {...textDirection(
              /[֐-׿]/.test(hebrew.llmReading.bodyMd) ? "he" : hebrew.llmReading.lang,
            )}
          >
            <Markdown md={hebrew.llmReading.bodyMd} />
          </div>
          <div className={styles.actionRow}>
            <DiscardReadingButton
              endpoint={`/api/profiles/${profileId}/hebrew-reading?version=${version}`}
            />
          </div>
        </section>
      ) : (
        <>
          {streamText !== null && (
            <section
              className={styles.hebrewSection}
              aria-label={t("AI synthesis (generating)")}
            >
              <h3 className={styles.hebrewTitle}>{t("AI synthesis")}</h3>
              <p className={styles.hebrewSource}>
                {busy ? t("Generating…") : t("Finishing up…")}
              </p>
              <div
                className={styles.hebrewBody}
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
              <span className={styles.muted}>
                {" "}
                {uiLang === "he" ? t("Written in Hebrew.") : t("Written in English.")}{" "}
                {t("Runs once for this chart version and is stored permanently.")}
              </span>
              {genError && <p className={styles.error}>{genError}</p>}
            </div>
          )}
        </>
      )}
    </div>
  );
}
