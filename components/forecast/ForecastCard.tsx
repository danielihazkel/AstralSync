"use client";

import { useCallback, useEffect, useState } from "react";
import Markdown from "@/components/Markdown";
import { useUiLanguage } from "@/components/useUiLanguage";
import { textDirection } from "@/lib/languageSettings";
import { todayLocalDate } from "@/components/atDate";
import type { ForecastSky } from "@/lib/forecastSky";
import PeriodSky from "./PeriodSky";
import { useStreamedGeneration } from "@/components/useStreamedGeneration";
import { useT } from "@/components/i18n/useT";
import type { UiLanguage } from "@/lib/appSettingsMeta";
import { formatCivilDate, formatDate } from "@/lib/i18n/format";
import type { TFunction } from "@/lib/i18n/translate";
import discardStyles from "@/components/profiles/DeleteProfileButton.module.css";
import styles from "./forecast.module.css";

export type ForecastMode = "western" | "hebrew";
export type ForecastKind = "day" | "week" | "month";

interface CivilDate {
  year: number;
  month: number;
  day: number;
}

interface ForecastResponse {
  period: { kind: ForecastKind; start: CivilDate; end: CivilDate; days: number };
  natalVersion: number;
  /** The computed period summary — present whether or not AI is on. */
  sky: ForecastSky;
  forecast: {
    bodyMd: string;
    modelName: string | null;
    contentVersion: string | null;
    createdAt: string;
    natalVersion: number;
    /** Language the forecast was written in. */
    lang?: string;
  } | null;
}

type State =
  | { kind: "loading" }
  | { kind: "data"; data: ForecastResponse }
  | { kind: "offline" }
  | { kind: "error" };

function fmtCivil(lang: UiLanguage, d: CivilDate): string {
  return formatCivilDate(lang, civilParam(d), {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** CivilDate → "YYYY-MM-DD", the route's `date` param. */
function civilParam(d: CivilDate): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.year}-${pad(d.month)}-${pad(d.day)}`;
}

function periodLabel(lang: UiLanguage, p: ForecastResponse["period"]): string {
  if (p.kind === "day") return fmtCivil(lang, p.start);
  return `${fmtCivil(lang, p.start)} – ${fmtCivil(lang, p.end)}`;
}

function discardLabel(t: TFunction, kind: ForecastKind): string {
  if (kind === "day") return t("Discard this day forecast");
  if (kind === "week") return t("Discard this week forecast");
  return t("Discard this month forecast");
}

/**
 * One forecast cell (mode × kind): shows the stored AI forecast for the
 * current period, or a generate button when none exists. Cached per period
 * server-side — regenerating requires an explicit discard. Client-fetched
 * (TransitsPanel pattern) because the period key changes with the kind
 * switcher without a navigation.
 */
export default function ForecastCard({
  profileId,
  mode,
  kind,
  llmEnabled,
  heading,
}: {
  profileId: number;
  mode: ForecastMode;
  kind: ForecastKind;
  llmEnabled: boolean;
  heading?: string;
}) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [discarding, setDiscarding] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const {
    busy: generating,
    streamText,
    generate: streamGenerate,
    reset,
  } = useStreamedGeneration();
  const uiLang = useUiLanguage();
  const t = useT();
  const busy = discarding || generating;

  const query = `mode=${mode}&kind=${kind}`;

  const load = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setState({ kind: "offline" });
      return;
    }
    setState({ kind: "loading" });
    setActionError(null);
    setConfirming(false);
    let res: Response;
    try {
      // The browser's today, not the server's: the period is the user's
      // day/week/month wherever the server happens to keep its clock.
      res = await fetch(
        `/api/profiles/${profileId}/forecast?${query}&date=${todayLocalDate()}`,
      );
    } catch {
      setState({ kind: "offline" });
      return;
    }
    if (!res.ok) {
      setState({ kind: "error" });
      return;
    }
    setState({ kind: "data", data: await res.json() });
  }, [profileId, query]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const onOnline = () => {
      setState((s) => {
        if (s.kind === "offline") void load();
        return s;
      });
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [load]);

  // Generate and discard act on the period on screen, never on whatever
  // "today" is by the time the button is pressed — across midnight (or a
  // week/month boundary) those used to be different periods.
  const shownDate =
    state.kind === "data" ? civilParam(state.data.period.start) : todayLocalDate();

  async function generate() {
    setActionError(null);
    const result = await streamGenerate(
      `/api/profiles/${profileId}/forecast?stream=1`,
      { mode, kind, date: shownDate },
    );
    if (result.ok || result.status === 409 || result.errorCode === "already_generated") {
      // 409 ⇒ generated concurrently or hook toggled — reload shows reality.
      await load();
      reset();
      return;
    }
    reset();
    setActionError(
      result.status === 502 || result.errorCode === "llm_unavailable"
        ? t(
            "The language model isn't reachable right now. Your charts and stored forecasts are unaffected — try again once it's running.",
          )
        : t("Could not generate the forecast."),
    );
  }

  async function discard() {
    setDiscarding(true);
    setActionError(null);
    const res = await fetch(
      `/api/profiles/${profileId}/forecast?${query}&date=${shownDate}`,
      { method: "DELETE" },
    ).catch(() => null);
    setDiscarding(false);
    // 404 ⇒ discarded concurrently — reload shows reality either way.
    if (!res || (!res.ok && res.status !== 404)) {
      setActionError(t("Discard failed — is the server running?"));
      return;
    }
    void load();
  }

  const title =
    heading ?? (mode === "western" ? t("Western transits") : t("Hebrew (Mazal)"));

  if (state.kind === "loading") {
    return (
      <section className={styles.card} aria-label={title}>
        <h3 className={styles.cardTitle}>{title}</h3>
        <p className={styles.muted}>{t("Loading forecast…")}</p>
      </section>
    );
  }
  if (state.kind === "offline" || state.kind === "error") {
    return (
      <section className={styles.card} aria-label={title}>
        <h3 className={styles.cardTitle}>{title}</h3>
        <div className={styles.notice} role="status">
          <p>
            {state.kind === "offline"
              ? t(
                  "Forecasts need a live connection. Stored charts and readings still work offline.",
                )
              : t("Could not load the forecast right now.")}
          </p>
          <button onClick={() => void load()}>{t("Retry")}</button>
        </div>
      </section>
    );
  }

  const { period, natalVersion, sky, forecast } = state.data;
  // The stored language decides; sniffing the body still catches a model
  // that slipped into Hebrew under an English prompt.
  const bodyLang =
    forecast && /[֐-׿]/.test(forecast.bodyMd) ? "he" : (forecast?.lang ?? "en");

  return (
    <section className={styles.card} aria-label={title}>
      <h3 className={styles.cardTitle}>{title}</h3>
      <p className={styles.provenance}>{periodLabel(t.lang, period)}</p>
      <PeriodSky sky={sky} />

      {forecast ? (
        <>
          {forecast.natalVersion !== natalVersion && (
            <p className={styles.staleNote}>
              {t(
                "Generated against chart version {stored}; the current version is {current}. Discard to regenerate against the current chart.",
                { stored: forecast.natalVersion, current: natalVersion },
              )}
            </p>
          )}
          <div className={styles.body} {...textDirection(bodyLang)}>
            <Markdown md={forecast.bodyMd} />
          </div>
          <p className={styles.provenance}>
            {t("Generated by {model} on {date} — stored for this period.", {
              model: forecast.modelName ?? t("a local model"),
              date: formatDate(t.lang, forecast.createdAt),
            })}
          </p>
          <div className={styles.actionRow}>
            {confirming ? (
              <span className={discardStyles.confirmRow}>
                {actionError ? (
                  <span className={discardStyles.error}>{actionError}</span>
                ) : (
                  <span className={discardStyles.prompt}>
                    {t(
                      "Discard this forecast? The text is removed permanently, but a new one can be generated.",
                    )}
                  </span>
                )}
                <button
                  className={discardStyles.confirm}
                  onClick={discard}
                  disabled={busy}
                >
                  {busy ? t("Discarding…") : t("Discard")}
                </button>
                <button
                  className={discardStyles.cancel}
                  onClick={() => {
                    setConfirming(false);
                    setActionError(null);
                  }}
                  disabled={busy}
                >
                  {t("Cancel")}
                </button>
              </span>
            ) : (
              <button
                className={discardStyles.trigger}
                onClick={() => setConfirming(true)}
                aria-label={discardLabel(t, kind)}
              >
                {t("Discard")}
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          {streamText !== null ? (
            <div className={styles.body} aria-live="polite">
              <div {...textDirection(uiLang)}>
                <Markdown md={streamText} />
              </div>
              <p className={styles.hint}>
                {generating ? t("Generating…") : t("Finishing up…")}
              </p>
            </div>
          ) : llmEnabled ? (
            <p className={styles.muted}>
              {t("No AI forecast has been generated for this period yet.")}
            </p>
          ) : null}
          {llmEnabled ? (
            <div className={styles.actionRow}>
              <button onClick={generate} disabled={busy}>
                {busy ? t("Generating…") : t("Generate forecast")}
              </button>
              <span className={styles.hint}>
                {" "}
                {t("Runs once per period and is stored until discarded.")}
              </span>
              {actionError && <p className={styles.error}>{actionError}</p>}
            </div>
          ) : (
            <p className={styles.hint}>
              {t(
                "Computed from the ephemeris. An AI-written forecast can be added by choosing an AI provider in Settings.",
              )}
            </p>
          )}
        </>
      )}
    </section>
  );
}
