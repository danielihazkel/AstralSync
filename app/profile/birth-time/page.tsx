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
import ViewShell from "@/components/view/ViewShell";
import type { Hit, Point, SignSpan } from "@/lib/rectification";
import { profileHref, profileSubpageHref } from "@/lib/routes";
import { positiveIntParam } from "@/lib/viewCodec";
import type { ProfileBirthTimePageData } from "@/lib/views/profileBirthTimePage";
import styles from "./birthTime.module.css";

function hhmm(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function pointName(p: Point): string {
  if (p === "ascendant") return "Ascendant";
  if (p === "mc") return "MC";
  return PLANET_NAMES[p];
}

function hitText(h: Hit): string {
  const aspect = ASPECT_NAMES[h.aspect].toLowerCase();
  const orb = `${h.orb.toFixed(2)}°`;
  switch (h.technique) {
    case "solar_arc":
      return `Solar-arc ${pointName(h.mover)} ${aspect} natal ${pointName(h.target)} (${orb})`;
    case "progressed":
      return `Progressed ${pointName(h.mover)} ${aspect} natal ${pointName(h.target)} (${orb})`;
    case "transit":
      return `Transiting ${pointName(h.mover)} ${aspect} the ${pointName(h.target)} (${orb})`;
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
  return (
    <tr>
      <th scope="row">{label}</th>
      <td>
        {spans.length === 1 ? (
          <>{SIGN_NAMES[spans[0].sign]} throughout</>
        ) : (
          spans.map((s, i) => {
            const holdsRecorded =
              recorded !== null && recorded >= s.fromMinutes && recorded <= s.toMinutes;
            return (
              <span key={`${s.sign}-${s.fromMinutes}`}>
                {i > 0 && " · "}
                <span className={holdsRecorded ? styles.recordedSpan : undefined}>
                  {SIGN_NAMES[s.sign]} {hhmm(s.fromMinutes)}–{hhmm(s.toMinutes)}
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
      aria-label={`Scores for each candidate time from ${hhmm(first)} to ${hhmm(scored[scored.length - 1].minutes)}; the best are listed below.`}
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
      loadingText="Sweeping candidate birth times…"
      title={(d) => `${d.profile.displayName} — birth time`}
    >
      {(d) => <BirthTimeBody d={d} />}
    </ViewShell>
  );
}

function BirthTimeBody({ d }: { d: ProfileBirthTimePageData }) {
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
        <Link href={profileHref(id)}>← {profile.displayName}</Link>
      </p>
      <h1>Birth time</h1>
      <p>
        Recorded:{" "}
        <strong>
          {profile.birthTime ?? "unknown"}
          {profile.timeCertainty === "approx" && " (approximate)"}
        </strong>
        . A birth time decides the Ascendant, the MC and the houses, and
        sometimes the Moon&rsquo;s sign; the rest of the chart is the same for
        every time that day.
      </p>

      <nav className={styles.windows} aria-label="Window">
        {windows.map((w) =>
          w.key === windowKey ? (
            <span key={w.key} className={styles.windowActive} aria-current="true">
              {w.label}
            </span>
          ) : (
            <Link key={w.key} href={profileSubpageHref(id, "birth-time", { window: w.key })}>
              {w.label}
            </Link>
          ),
        )}
      </nav>
      {notes.clipped && (
        <p className={styles.muted}>
          This window stops at midnight: a birth time is only tested on its
          recorded date, so the hours past the date line are left out.
        </p>
      )}
      {notes.clockChange === "forward" && (
        <p className={styles.muted}>
          The clocks went forward inside this window. The skipped hour never
          happened on this date, so it is not tested.
        </p>
      )}
      {notes.clockChange === "back" && (
        <p className={styles.muted}>
          The clocks went back inside this window, so one hour happened twice;
          only its first pass (before the change) is tested.
        </p>
      )}

      <section className={styles.section} aria-labelledby="sensitivity">
        <h2 id="sensitivity">What changes from {hhmm(firstMinutes)} to {hhmm(lastMinutes)}</h2>
        <div className="tableWrap">
          <table className={styles.table}>
            <tbody>
              <SpanRow label="Ascendant" spans={sens.ascendant} recorded={recorded} />
              <SpanRow label="MC" spans={sens.mc} recorded={recorded} />
              <SpanRow label="Moon" spans={sens.moon} recorded={recorded} />
            </tbody>
          </table>
        </div>
        <p className={styles.muted}>
          The Ascendant moves about a degree every four minutes and the house
          cusps move with it, so a house placement within a few degrees of a
          cusp is only as certain as the minute of birth. The span holding the
          recorded time is highlighted.
        </p>
      </section>

      <section className={styles.section} aria-labelledby="rectify">
        <h2 id="rectify">Testing times against your life events</h2>
        {usable < 3 ? (
          <p>
            This needs at least three life events dated to the day or the
            month — {usable === 0 ? "there are none yet" : `there ${usable === 1 ? "is one" : `are ${usable}`}`}.
            Year-only dates are too coarse to time an angle.{" "}
            <Link href={profileHref(id, { tab: "life-events" })}>Add life events</Link>.
          </p>
        ) : (
          <>
            <p>
              Each candidate time is scored by how tightly its angles were
              triggered when your {usable} dated events happened: solar-arc
              directions to and from the Ascendant and MC, the progressed
              angles, and slow transits over the angles — hard aspects only,
              weighted by how precisely each event is dated, with extra weight
              when the angle suits the event (career on the MC, partnership on
              the Ascendant–Descendant).
            </p>
            {scored.length > 0 && (
              <ScoreChart
                scored={scored}
                recorded={recorded}
                picks={top.map((t) => t.minutes)}
              />
            )}
            <p className={styles.verdict}>
              {verdict.verdict === "clear"
                ? `A clear standout: the best time scores ${verdict.ratio.toFixed(1)}× the window's typical time.`
                : verdict.verdict === "suggestive"
                  ? `Suggestive, not decisive: the best time scores ${verdict.ratio.toFixed(1)}× the window's typical time.`
                  : `Inconclusive: the best time scores only ${Number.isFinite(verdict.ratio) ? verdict.ratio.toFixed(1) : "—"}× the window's typical time, so many times fit about as well. More events dated to the day would sharpen it.`}
            </p>
            <ol className={styles.candidates}>
              {top.map((t) => {
                // The loader attaches each pick's candidate angles.
                const c = { ascendant: t.ascendant, mc: t.mc };
                return (
                  <li key={t.minutes}>
                    <p>
                      <strong>{hhmm(t.minutes)}</strong>
                      {recorded !== null && t.minutes === recorded && " (the recorded time)"}{" "}
                      — Ascendant {formatDegreeInSign(c.ascendant % 30)}{" "}
                      {SIGN_NAMES[signOf(c.ascendant)]}, MC{" "}
                      {formatDegreeInSign(c.mc % 30)} {SIGN_NAMES[signOf(c.mc)]}
                      <span className={styles.muted}> · score {t.score.toFixed(1)}</span>
                    </p>
                    <details>
                      <summary>{t.hits.length} contacts</summary>
                      <ul className={styles.hits}>
                        {t.hits.map((h, i) => (
                          <li key={i}>
                            <span className={styles.eventTitle}>{eventTitles[h.eventId]}</span>:{" "}
                            {hitText(h)}
                          </li>
                        ))}
                      </ul>
                    </details>
                  </li>
                );
              })}
            </ol>
            <p className={styles.muted}>
              Rectification is an interpretive art, not a measurement: a
              handful of events can fit several times, and this never changes
              your profile. If a time convinces you,{" "}
              <Link href={profileSubpageHref(id, "edit")}>edit the birth time</Link>{" "}
              yourself — the chart keeps its earlier versions.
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
