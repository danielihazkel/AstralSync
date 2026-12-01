"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { signOf } from "@astralsync/astro-core";
import {
  ASPECT_NAMES,
  PLANET_NAMES,
  SIGN_NAMES,
  formatDegreeInSign,
} from "@/components/format";
import { useView } from "@/components/view/useView";
import { useT } from "@/components/i18n/useT";
import type { TFunction } from "@/lib/i18n/translate";
import ViewShell from "@/components/view/ViewShell";
import type { Hit, Point, SignSpan } from "@/lib/rectification";
import { profileHref, profileSubpageHref } from "@/lib/routes";
import { positiveIntParam } from "@/lib/viewCodec";
import type { ProfileBirthTimePageData } from "@/lib/views/profileBirthTimePage";
import styles from "./birthTime.module.css";

function hhmm(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function pointName(p: Point, t: TFunction): string {
  if (p === "ascendant") return t("Ascendant");
  if (p === "mc") return "MC";
  return t(PLANET_NAMES[p]);
}

function hitText(h: Hit, t: TFunction): string {
  const vars = {
    mover: pointName(h.mover, t),
    aspect: t(ASPECT_NAMES[h.aspect]).toLowerCase(),
    target: pointName(h.target, t),
    orb: `${h.orb.toFixed(2)}°`,
  };
  switch (h.technique) {
    case "solar_arc":
      return t("Solar-arc {mover} {aspect} natal {target} ({orb})", vars);
    case "progressed":
      return t("Progressed {mover} {aspect} natal {target} ({orb})", vars);
    case "transit":
      return t("Transiting {mover} {aspect} the {target} ({orb})", vars);
  }
}

function SpanRow({
  label,
  spans,
  recorded,
}: {
  label: string;
  spans: SignSpan[];
  recorded: number | null;
}) {
  const t = useT();
  return (
    <tr>
      <th scope="row">{label}</th>
      <td>
        {spans.length === 1 ? (
          <>{t("{sign} throughout", { sign: t(SIGN_NAMES[spans[0].sign]) })}</>
        ) : (
          spans.map((s, i) => {
            const holdsRecorded =
              recorded !== null && recorded >= s.fromMinutes && recorded <= s.toMinutes;
            return (
              <span key={`${s.sign}-${s.fromMinutes}`}>
                {i > 0 && " · "}
                <span className={holdsRecorded ? styles.recordedSpan : undefined}>
                  {t(SIGN_NAMES[s.sign])} {hhmm(s.fromMinutes)}–{hhmm(s.toMinutes)}
                </span>
              </span>
            );
          })
        )}
      </td>
    </tr>
  );
}

/** Scores across the window as a plain SVG bar chart, recorded time marked. */
function ScoreChart({
  scored,
  recorded,
  picks,
}: {
  scored: { minutes: number; score: number }[];
  recorded: number | null;
  picks: number[];
}) {
  const t = useT();
  const W = 640;
  const H = 120;
  const max = Math.max(...scored.map((s) => s.score), 1e-9);
  const first = scored[0].minutes;
  const span = Math.max(1, scored[scored.length - 1].minutes - first);
  const x = (m: number) => ((m - first) / span) * (W - 2) + 1;
  const barW = Math.max(1, (W - 2) / scored.length);
  return (
    <svg
      className={styles.chart}
      viewBox={`0 0 ${W} ${H + 18}`}
      role="img"
      aria-label={t(
        "Scores for each candidate time from {from} to {to}; the best are listed below.",
        { from: hhmm(first), to: hhmm(scored[scored.length - 1].minutes) },
      )}
    >
      {scored.map((s) => {
        const h = (s.score / max) * H;
        return (
          <rect
            key={s.minutes}
            x={x(s.minutes) - barW / 2}
            y={H - h}
            width={barW}
            height={h}
            className={picks.includes(s.minutes) ? styles.barPick : styles.bar}
          />
        );
      })}
      {recorded !== null && recorded >= first && recorded <= first + span && (
        <line x1={x(recorded)} x2={x(recorded)} y1={0} y2={H} className={styles.recordedLine} />
      )}
      <text x={1} y={H + 14} className={styles.axisLabel}>
        {hhmm(first)}
      </text>
      <text x={W - 1} y={H + 14} textAnchor="end" className={styles.axisLabel}>
        {hhmm(first + span)}
      </text>
    </svg>
  );
}

function BirthTimeView() {
  const t = useT();
  const params = useSearchParams();
  const id = positiveIntParam(params.get("id"));
  const requested = params.get("window");
  const url =
    id === null
      ? null
      : `/api/views/profile-birth-time?id=${id}${
          requested ? `&window=${encodeURIComponent(requested)}` : ""
        }`;
  const { state, refresh } = useView<ProfileBirthTimePageData>(url);
  return (
    <ViewShell
      state={state}
      refresh={refresh}
      loadingText={t("Sweeping candidate birth times…")}
      title={(d) => t("{name} — birth time", { name: d.profile.displayName })}
    >
      {(d) => <BirthTimeBody d={d} />}
    </ViewShell>
  );
}

function BirthTimeBody({ d }: { d: ProfileBirthTimePageData }) {
  const t = useT();
  const {
    profile,
    recorded,
    windowKey,
    windows,
    notes,
    sens,
    firstMinutes,
    lastMinutes,
    usable,
    scored,
    top,
    eventTitles,
  } = d;
  const id = profile.id;
  // The loader sends a non-finite ratio as null (JSON has no Infinity).
  const verdict = { ...d.verdict, ratio: d.verdict.ratio ?? Infinity };

  return (
    <main className={styles.page}>
      <p className={styles.muted}>
        <Link href={profileHref(id)}>
          {t.lang === "he" ? "→" : "←"} {profile.displayName}
        </Link>
      </p>
      <h1>{t("Birth time")}</h1>
      <p>
        {t("Recorded:")}{" "}
        <strong>
          {profile.birthTime ?? t("unknown")}
          {profile.timeCertainty === "approx" && ` (${t("approximate")})`}
        </strong>
        .{" "}
        {t(
          "A birth time decides the Ascendant, the MC and the houses, and sometimes the Moon’s sign; the rest of the chart is the same for every time that day.",
        )}
      </p>

      <nav className={styles.windows} aria-label={t("Window")}>
        {windows.map((w) =>
          w.key === windowKey ? (
            <span key={w.key} className={styles.windowActive} aria-current="true">
              {t(w.label)}
            </span>
          ) : (
            <Link key={w.key} href={profileSubpageHref(id, "birth-time", { window: w.key })}>
              {t(w.label)}
            </Link>
          ),
        )}
      </nav>
      {notes.clipped && (
        <p className={styles.muted}>
          {t(
            "This window stops at midnight: a birth time is only tested on its recorded date, so the hours past the date line are left out.",
          )}
        </p>
      )}
      {notes.clockChange === "forward" && (
        <p className={styles.muted}>
          {t(
            "The clocks went forward inside this window. The skipped hour never happened on this date, so it is not tested.",
          )}
        </p>
      )}
      {notes.clockChange === "back" && (
        <p className={styles.muted}>
          {t(
            "The clocks went back inside this window, so one hour happened twice; only its first pass (before the change) is tested.",
          )}
        </p>
      )}

      <section className={styles.section} aria-labelledby="sensitivity">
        <h2 id="sensitivity">
          {t("What changes from {from} to {to}", {
            from: hhmm(firstMinutes),
            to: hhmm(lastMinutes),
          })}
        </h2>
        <div className="tableWrap">
          <table className={styles.table}>
            <tbody>
              <SpanRow label={t("Ascendant")} spans={sens.ascendant} recorded={recorded} />
              <SpanRow label="MC" spans={sens.mc} recorded={recorded} />
              <SpanRow label={t("Moon")} spans={sens.moon} recorded={recorded} />
            </tbody>
          </table>
        </div>
        <p className={styles.muted}>
          {t(
            "The Ascendant moves about a degree every four minutes and the house cusps move with it, so a house placement within a few degrees of a cusp is only as certain as the minute of birth. The span holding the recorded time is highlighted.",
          )}
        </p>
      </section>

      <section className={styles.section} aria-labelledby="rectify">
        <h2 id="rectify">{t("Testing times against your life events")}</h2>
        {usable < 3 ? (
          <p>
            {t("This needs at least three life events dated to the day or the month — {have}.", {
              have:
                usable === 0
                  ? t("there are none yet")
                  : usable === 1
                    ? t("there is one")
                    : t("there are {count}", { count: usable }),
            })}{" "}
            {t("Year-only dates are too coarse to time an angle.")}{" "}
            <Link href={profileHref(id, { tab: "life-events" })}>{t("Add life events")}</Link>.
          </p>
        ) : (
          <>
            <p>
              {t(
                "Each candidate time is scored by how tightly its angles were triggered when your {count} dated events happened: solar-arc directions to and from the Ascendant and MC, the progressed angles, and slow transits over the angles — hard aspects only, weighted by how precisely each event is dated, with extra weight when the angle suits the event (career on the MC, partnership on the Ascendant–Descendant).",
                { count: usable },
              )}
            </p>
            {scored.length > 0 && (
              <ScoreChart
                scored={scored}
                recorded={recorded}
                picks={top.map((cand) => cand.minutes)}
              />
            )}
            <p className={styles.verdict}>
              {verdict.verdict === "clear"
                ? t(
                    "A clear standout: the best time scores {ratio}× the window's typical time.",
                    { ratio: verdict.ratio.toFixed(1) },
                  )
                : verdict.verdict === "suggestive"
                  ? t(
                      "Suggestive, not decisive: the best time scores {ratio}× the window's typical time.",
                      { ratio: verdict.ratio.toFixed(1) },
                    )
                  : t(
                      "Inconclusive: the best time scores only {ratio}× the window's typical time, so many times fit about as well. More events dated to the day would sharpen it.",
                      {
                        ratio: Number.isFinite(verdict.ratio) ? verdict.ratio.toFixed(1) : "—",
                      },
                    )}
            </p>
            <ol className={styles.candidates}>
              {top.map((cand) => {
                // The loader attaches each pick's candidate angles.
                const c = { ascendant: cand.ascendant, mc: cand.mc };
                return (
                  <li key={cand.minutes}>
                    <p>
                      <strong>{hhmm(cand.minutes)}</strong>
                      {recorded !== null &&
                        cand.minutes === recorded &&
                        ` (${t("the recorded time")})`}{" "}
                      —{" "}
                      {t("Ascendant {asc} {ascSign}, MC {mc} {mcSign}", {
                        asc: formatDegreeInSign(c.ascendant % 30),
                        ascSign: t(SIGN_NAMES[signOf(c.ascendant)]),
                        mc: formatDegreeInSign(c.mc % 30),
                        mcSign: t(SIGN_NAMES[signOf(c.mc)]),
                      })}
                      <span className={styles.muted}>
                        {" "}
                        · {t("score {score}", { score: cand.score.toFixed(1) })}
                      </span>
                    </p>
                    <details>
                      <summary>
                        {t.n(cand.hits.length, "{count} contacts", "{count} contacts")}
                      </summary>
                      <ul className={styles.hits}>
                        {cand.hits.map((h, i) => (
                          <li key={i}>
                            <span className={styles.eventTitle}>{eventTitles[h.eventId]}</span>:{" "}
                            {hitText(h, t)}
                          </li>
                        ))}
                      </ul>
                    </details>
                  </li>
                );
              })}
            </ol>
            <p className={styles.muted}>
              {t(
                "Rectification is an interpretive art, not a measurement: a handful of events can fit several times, and this never changes your profile. If a time convinces you,",
              )}{" "}
              <Link href={profileSubpageHref(id, "edit")}>{t("edit the birth time")}</Link>{" "}
              {t("yourself — the chart keeps its earlier versions.")}
            </p>
          </>
        )}
      </section>
    </main>
  );
}

export default function BirthTimePage() {
  return (
    <Suspense>
      <BirthTimeView />
    </Suspense>
  );
}
