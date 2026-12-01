"use client";

import { useCallback, useEffect, useState } from "react";
import type {
  ElectionalDay,
  ElectionalNatal,
  Intent,
  ScoredWindow,
} from "@/lib/electional";
import type { HomeLocation } from "@/lib/today";
import { loadHomeLocation } from "@/lib/homeLocation";
import { CLASSICAL_PLANET_LABELS, SIGN_NAMES } from "@/components/format";
import HomeLocationPicker from "@/components/settings/HomeLocationPicker";
import { buildIcs } from "@/lib/ics";
import { downloadIcs } from "@/components/downloadIcs";
import { electionalDayIcsEvents } from "./calendarIcsEvents";
import { timeOf } from "./calendarFormat";
import { useT } from "@/components/i18n/useT";
import type { TFunction } from "@/lib/i18n/translate";
import styles from "./calendar.module.css";

/** Local copy of the intent list (lib/electional's INTENT_LABELS is a value
 *  export in an ephemeris-importing module); shared with the almanac. */
export const INTENT_OPTIONS: Array<{ value: Intent; label: string }> = [
  { value: "communication", label: "Communication & contracts" },
  { value: "love", label: "Love & beauty" },
  { value: "action", label: "Action & courage" },
  { value: "growth", label: "Growth & fortune" },
  { value: "commitment", label: "Commitment & structure" },
  { value: "visibility", label: "Visibility & leadership" },
  { value: "home", label: "Home & family" },
];

/** One selectable chart for natal-aware scoring, built from the lean
 *  profile list (`GET /api/profiles` already ships latest placements). */
interface ElectionalProfile {
  id: number;
  displayName: string;
  /** The primary ("my") chart is preselected once the list loads. */
  isPrimary: boolean;
  natal: ElectionalNatal;
}

interface ProfileListEntry {
  id: number;
  displayName: string;
  isSolarChart: boolean;
  latestVersion: number;
  isPrimary?: boolean;
  placements: Array<{ planet: string; longitude: number }> | null;
}

function toElectionalProfiles(list: ProfileListEntry[]): ElectionalProfile[] {
  const out: ElectionalProfile[] = [];
  for (const p of list) {
    const sun = p.placements?.find((pl) => pl.planet === "sun");
    if (!sun) continue;
    const moon = p.placements?.find((pl) => pl.planet === "moon");
    out.push({
      id: p.id,
      displayName: p.displayName,
      isPrimary: p.isPrimary === true,
      natal: {
        key: `${p.id}v${p.latestVersion}`,
        sunLongitude: sun.longitude,
        // A solar chart's Moon is a noon estimate — never build a personal
        // factor on it.
        moonLongitude: p.isSolarChart ? null : (moon?.longitude ?? null),
      },
    });
  }
  return out;
}

function todayStr(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function timeRange(w: ScoredWindow, t: TFunction): string {
  return `${timeOf(w.startUtc, t.lang)}–${timeOf(w.endUtc, t.lang)}`;
}

/** A window's verdict word ("good" / "mixed" / "avoid"), translated. */
export function verdictLabel(t: TFunction, v: ScoredWindow["verdict"]): string {
  if (v === "good") return t("good");
  if (v === "mixed") return t("mixed");
  return t("avoid");
}

const VERDICT_CLASS: Record<ScoredWindow["verdict"], string> = {
  good: styles.windowGood,
  mixed: styles.windowMixed,
  avoid: styles.windowAvoid,
};

/**
 * The Sky Calendar's "Day picker" view: rule-based electional windows for
 * one local day. With a home location the day splits into 24 planetary
 * hours; without one it scores the whole day. Every window lists its
 * factors — nothing is a black box.
 */
export default function DayPicker() {
  const t = useT();
  const [dateStr, setDateStr] = useState(todayStr());
  const [intent, setIntent] = useState<Intent | "">("");
  const [location, setLocation] = useState<HomeLocation | null>(null);
  const [picking, setPicking] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [result, setResult] = useState<ElectionalDay | null>(null);
  // Natal-aware mode: charts fetched once when online; the selector simply
  // stays hidden offline — the mundane picker keeps its offline promise.
  const [profiles, setProfiles] = useState<ElectionalProfile[]>([]);
  const [profileId, setProfileId] = useState<number | "">("");

  useEffect(() => {
    setLocation(loadHomeLocation());
    setLoaded(true);
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/profiles");
        if (!res.ok) return;
        const body = (await res.json()) as { profiles: ProfileListEntry[] };
        if (cancelled) return;
        const list = toElectionalProfiles(body.profiles);
        setProfiles(list);
        const primary = list.find((p) => p.isPrimary);
        if (primary) setProfileId((cur) => (cur === "" ? primary.id : cur));
      } catch {
        // Offline or unreachable: natal-aware mode is simply unavailable.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const recompute = useCallback(async () => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
    if (!m) return;
    setResult(null);
    const { scoreDay } = await import("@/lib/electional");
    setResult(
      scoreDay({
        year: Number(m[1]),
        month: Number(m[2]),
        day: Number(m[3]),
        location,
        intent: intent === "" ? null : intent,
        natal:
          profiles.find((p) => p.id === profileId)?.natal ?? null,
        t,
      }),
    );
  }, [dateStr, intent, location, profiles, profileId, t]);

  useEffect(() => {
    if (!loaded) return;
    void recompute();
  }, [loaded, recompute]);

  return (
    <div className={styles.panel}>
      <div className={styles.locationRow}>
        <label>
          {t("Day")}{" "}
          <input
            type="date"
            value={dateStr}
            onChange={(e) => setDateStr(e.target.value)}
          />
        </label>
        <label>
          {t("Intent")}{" "}
          <select
            value={intent}
            onChange={(e) => setIntent(e.target.value as Intent | "")}
          >
            <option value="">{t("Any")}</option>
            {INTENT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {t(o.label)}
              </option>
            ))}
          </select>
        </label>
        {profiles.length > 0 && (
          <label>
            {t("For")}{" "}
            <select
              value={profileId}
              onChange={(e) =>
                setProfileId(
                  e.target.value === "" ? "" : Number(e.target.value),
                )
              }
            >
              <option value="">{t("Anyone (mundane)")}</option>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.displayName}
                </option>
              ))}
            </select>
          </label>
        )}
        {location ? (
          <span className={styles.muted}>
            {t("Hours for {place}", { place: location.label })}{" "}
            <button onClick={() => setPicking(true)}>{t("Change")}</button>
          </span>
        ) : (
          <span className={styles.muted}>
            {t("No home location — scoring the whole day.")}{" "}
            <button onClick={() => setPicking(true)}>{t("Set location")}</button>
          </span>
        )}
      </div>

      {picking && (
        <HomeLocationPicker
          onPick={(loc) => {
            setLocation(loc);
            setPicking(false);
          }}
          onCancel={() => setPicking(false)}
        />
      )}

      {result === null ? (
        <p className={styles.muted}>{t("Scoring the day…")}</p>
      ) : (
        <>
          <p>
            {t("Moon in {sign}", { sign: t(SIGN_NAMES[result.moonSign]) })} ·{" "}
            {t("{planet} rules the day", {
              planet: t(CLASSICAL_PLANET_LABELS[result.dayRuler]),
            })}
            {result.mercuryRetrograde && ` · ${t("Mercury retrograde")}`}{" "}
            <button
              onClick={() => {
                const label =
                  INTENT_OPTIONS.find((o) => o.value === intent)?.label ?? null;
                downloadIcs(
                  buildIcs(
                    electionalDayIcsEvents(
                      result,
                      label ? t(label) : null,
                      t,
                      intent === "" ? null : intent,
                    ),
                    {
                      calName: `AstralSync electional — ${result.date}`,
                    },
                  ),
                  `astralsync-electional-${result.date}`,
                );
              }}
            >
              {t("Export .ics")}
            </button>
          </p>
          <ul className={styles.windowList}>
            {result.windows.map((w) => (
              <li
                key={w.startUtc}
                className={`${styles.window} ${VERDICT_CLASS[w.verdict]}`}
              >
                <span>
                  <strong>{timeRange(w, t)}</strong>
                  {w.hourRuler && (
                    <>
                      {" "}
                      ·{" "}
                      {w.isDay === false
                        ? t("{planet} hour (night)", {
                            planet: t(CLASSICAL_PLANET_LABELS[w.hourRuler]),
                          })
                        : t("{planet} hour", {
                            planet: t(CLASSICAL_PLANET_LABELS[w.hourRuler]),
                          })}
                    </>
                  )}{" "}
                  · {verdictLabel(t, w.verdict)}
                </span>
                {w.factors.length > 0 && (
                  <ul className={styles.factorList}>
                    {w.factors.map((f) => (
                      <li key={f.label}>
                        {f.label}
                        {f.score !== 0 &&
                          ` (${f.score > 0 ? "+" : ""}${f.score})`}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
          <p className={styles.muted}>
            {t(
              "Rule-based, not a prediction: void-of-course Moon marks a window “avoid”; the Moon’s applying aspect, the planetary hour and day ruler for your intent, and Mercury retrograde do the rest.",
            )}{" "}
            {t("Moon sign is shown but never scored.")}
            {profileId !== "" &&
              ` ${t("With a chart selected, factors marked “your natal” add that person's transits: benefics supporting or malefics afflicting the natal Sun and Moon, and the Moon perfecting a contact to them inside a window.")}`}
          </p>
        </>
      )}
    </div>
  );
}
