"use client";

import type {
  AngleAspect,
  AntisciaContact,
  AspectType,
  DeclinationAspect,
  Placement,
  Planet,
  PlanetDeclination,
  PointPlacement,
} from "@astralsync/astro-core";
import {
  ANGLE_GLYPH_LABELS,
  ANGLE_NAMES,
  ANTISCIA_NAMES,
  ASPECT_NAMES,
  DECLINATION_ASPECT_NAMES,
  DIGNITY_NAMES,
  PLANET_NAMES,
  POINT_NAMES,
  SIGN_NAMES,
  SOLAR_CONDITION_NAMES,
  formatDeclination,
  formatDegreeInSign,
} from "@/components/format";
import { useT } from "@/components/i18n/useT";
import type { TFunction } from "@/lib/i18n/translate";
import type { UiLanguage } from "@/lib/appSettingsMeta";
import type { ChartDignities } from "@/lib/dignityDisplay";
import { motionKey, type AspectMotion } from "@/lib/aspectMotion";
import { PLANET_GLYPH_CHARS, POINT_GLYPH_CHARS } from "./glyphs";
import UncertaintyBadge from "./UncertaintyBadge";
import type { TwoRingRow } from "@/lib/wheelTableRows";
import styles from "./chart.module.css";

/**
 * The wheels' accessible table twins: the same placements and aspects the
 * SVG draws, as real tables — the reading surface for screen readers and
 * anyone who prefers text (ChartWheel's Wheel | Table switch). Pure render,
 * TransitTables-style; the host owns headings and view switching.
 */

function declinationCell(d: PlanetDeclination | undefined, t: TFunction) {
  if (!d) return "—";
  return (
    <>
      {formatDeclination(d.declination, t.lang)}
      {d.outOfBounds && (
        <span
          className={styles.retro}
          title={t("Out of bounds — beyond the Sun's maximum declination")}
        >
          {" "}
          {t("OOB")}
        </span>
      )}
    </>
  );
}

/** "Domicile · Combust" cell text, or null when the row has nothing.
 *  Pass the caller's `t` to get the labels in the UI language. */
export function dignityCellText(
  d: { dignity: keyof typeof DIGNITY_NAMES | null; solar: keyof typeof SOLAR_CONDITION_NAMES | null } | undefined,
  tr: (en: string) => string = (en) => en,
): string | null {
  if (!d) return null;
  const parts = [
    d.dignity && tr(DIGNITY_NAMES[d.dignity]),
    d.solar && tr(SOLAR_CONDITION_NAMES[d.solar]),
  ].filter((x): x is string => Boolean(x));
  return parts.length > 0 ? parts.join(" · ") : null;
}

export function PlacementsTable({
  placements,
  points = [],
  showHouses,
  positionHeader,
  houseHeader,
  moonUncertain = false,
  moonReason,
  dignities,
  declinations,
}: {
  placements: Placement[];
  points?: PointPlacement[];
  showHouses: boolean;
  positionHeader?: string;
  houseHeader?: string;
  moonUncertain?: boolean;
  moonReason?: string;
  /** Read-time essential dignity + solar condition per planet; when present
   *  the table grows a Dignity column (points and neutral planets show "—"). */
  dignities?: ChartDignities;
  /** Read-time declinations per planet; when present the table grows a
   *  Declination column with an OOB tag past the obliquity (points "—"). */
  declinations?: PlanetDeclination[];
}) {
  const t = useT();
  const declinationOf = declinations
    ? new Map(declinations.map((d) => [d.planet, d]))
    : null;
  return (
    <div className="tableWrap">
      <table className={styles.table} aria-label={t("Placements")}>
        <thead>
          <tr>
            <th scope="col">{t("Body")}</th>
            <th scope="col">{positionHeader ?? t("Position")}</th>
            {showHouses && <th scope="col">{houseHeader ?? t("House")}</th>}
            {dignities && <th scope="col">{t("Dignity")}</th>}
            {declinationOf && <th scope="col">{t("Declination")}</th>}
          </tr>
        </thead>
        <tbody>
          {placements.map((p) => (
            <tr key={p.planet}>
              <td>
                <span className={styles.tableGlyph} aria-hidden="true">
                  {PLANET_GLYPH_CHARS[p.planet] + "︎"}
                </span>
                {t(PLANET_NAMES[p.planet])}
                {p.retrograde && (
                  <span className={styles.retro} title={t("Retrograde")}>
                    {" "}
                    ℞
                  </span>
                )}
              </td>
              <td>
                {formatDegreeInSign(p.degreeInSign)} {t(SIGN_NAMES[p.sign])}
                {p.planet === "moon" && moonUncertain && moonReason && (
                  <UncertaintyBadge reason={moonReason} />
                )}
              </td>
              {showHouses && <td>{p.house}</td>}
              {dignities && (
                <td>{dignityCellText(dignities[p.planet], t) ?? "—"}</td>
              )}
              {declinationOf && (
                <td>{declinationCell(declinationOf.get(p.planet), t)}</td>
              )}
            </tr>
          ))}
          {points.map((p) => (
            <tr key={p.point}>
              <td>
                <span className={styles.tableGlyph} aria-hidden="true">
                  {POINT_GLYPH_CHARS[p.point] + "︎"}
                </span>
                {t(POINT_NAMES[p.point])}
                {p.retrograde && (
                  <span className={styles.retro} title={t("Retrograde")}>
                    {" "}
                    ℞
                  </span>
                )}
              </td>
              <td>
                {formatDegreeInSign(p.degreeInSign)} {t(SIGN_NAMES[p.sign])}
              </td>
              {showHouses && <td>{p.house}</td>}
              {dignities && <td>—</td>}
              {declinationOf && <td>—</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function positionCell(
  p: { degreeInSign: number; sign: keyof typeof SIGN_NAMES; retrograde: boolean },
  t: TFunction,
) {
  return (
    <>
      {formatDegreeInSign(p.degreeInSign)} {t(SIGN_NAMES[p.sign])}
      {p.retrograde && (
        <span className={styles.retro} title={t("Retrograde")}>
          {" "}
          ℞
        </span>
      )}
    </>
  );
}

/**
 * Table twin of a two-ring wheel (transit/progressed/synastry overlays):
 * one row per planet, both rings' positions side by side. Aspects are
 * deliberately absent — every host already renders its cross-aspect list as
 * the accessible aspect surface. The optional house column shows the
 * right-hand (moving/overlaid) body's house.
 */
export function TwoRingTable({
  rows,
  leftHeader,
  rightHeader,
  showHouses = false,
  houseHeader,
}: {
  rows: TwoRingRow[];
  leftHeader: string;
  rightHeader: string;
  showHouses?: boolean;
  houseHeader?: string;
}) {
  const t = useT();
  return (
    <div className="tableWrap">
      <table
        className={styles.table}
        aria-label={t("{left} and {right} positions", {
          left: leftHeader,
          right: rightHeader,
        })}
      >
        <thead>
          <tr>
            <th scope="col">{t("Planet")}</th>
            <th scope="col">{leftHeader}</th>
            <th scope="col">{rightHeader}</th>
            {showHouses && <th scope="col">{houseHeader ?? t("House")}</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.planet}>
              <td>
                <span className={styles.tableGlyph} aria-hidden="true">
                  {PLANET_GLYPH_CHARS[row.planet] + "︎"}
                </span>
                {t(PLANET_NAMES[row.planet])}
              </td>
              <td>{positionCell(row.left, t)}</td>
              <td>{positionCell(row.right, t)}</td>
              {showHouses && <td>{row.right.house}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Structural slice shared by Aspect and CrossAspect. */
export interface AspectRow {
  a: Planet;
  b: Planet;
  type: AspectType;
  orb: number;
}

function motionCell(motion: AspectMotion, key: string, t: TFunction) {
  const applying = motion[key];
  if (applying === undefined) return <td>—</td>;
  return <td>{applying ? t("applying") : t("separating")}</td>;
}

/** "Transiting Mars" / "מאדים בטרנזיט": a (translated) qualifier with a
 *  body name. English puts the qualifier first, Hebrew after the noun. */
export function qualifiedName(
  qualifier: string,
  body: string,
  lang: UiLanguage,
): string {
  return lang === "he" ? `${body} ${qualifier}` : `${qualifier} ${body}`;
}

/** "Progressed Mars" — the optional side qualifier with the body name, in
 *  the UI language's word order. */
function sideLabel(prefix: string | undefined, body: string, t: TFunction) {
  return prefix ? qualifiedName(prefix, body, t.lang) : body;
}

export function AspectTable({
  aspects,
  angleAspects = [],
  declinationAspects = [],
  antisciaContacts = [],
  motion,
  aPrefix,
  bPrefix,
}: {
  aspects: AspectRow[];
  /** Read-time aspects to the chart's ASC/MC, appended after the planet
   *  pairs (never part of the stored aspect list). */
  angleAspects?: AngleAspect[];
  /** Read-time parallels/contraparallels (fixed 1° declination orb),
   *  appended last — never part of the stored aspect list. */
  declinationAspects?: DeclinationAspect[];
  /** Read-time solstitial-axis reflections (fixed 1° orb), appended after
   *  the declination rows — never part of the stored aspect list. */
  antisciaContacts?: AntisciaContact[];
  /** Applying/separating verdicts keyed by motionKey; when present the
   *  table grows a Motion column (rows without an entry render "—"). */
  motion?: AspectMotion;
  /** Optional qualifiers for the two sides, e.g. "Progressed" / "natal". */
  aPrefix?: string;
  bPrefix?: string;
}) {
  const t = useT();
  return (
    <div className="tableWrap">
      <table className={styles.table} aria-label={t("Aspects")}>
        <thead>
          <tr>
            <th scope="col">{t("Planet")}</th>
            <th scope="col">{t("Aspect")}</th>
            <th scope="col">{t("Body")}</th>
            <th scope="col">{t("Orb")}</th>
            {motion && <th scope="col">{t("Motion")}</th>}
          </tr>
        </thead>
        <tbody>
          {aspects.map((a, i) => (
            <tr key={`${a.a}-${a.b}-${a.type}-${i}`}>
              <td>
                <span className={styles.tableGlyph} aria-hidden="true">
                  {PLANET_GLYPH_CHARS[a.a] + "︎"}
                </span>
                {sideLabel(aPrefix, t(PLANET_NAMES[a.a]), t)}
              </td>
              <td>{t(ASPECT_NAMES[a.type])}</td>
              <td>
                <span className={styles.tableGlyph} aria-hidden="true">
                  {PLANET_GLYPH_CHARS[a.b] + "︎"}
                </span>
                {sideLabel(bPrefix, t(PLANET_NAMES[a.b]), t)}
              </td>
              <td>{a.orb.toFixed(1)}°</td>
              {motion && motionCell(motion, motionKey(a.a, a.b, a.type), t)}
            </tr>
          ))}
          {angleAspects.map((a, i) => (
            <tr key={`${a.planet}-${a.target}-${a.type}-${i}`}>
              <td>
                <span className={styles.tableGlyph} aria-hidden="true">
                  {PLANET_GLYPH_CHARS[a.planet] + "︎"}
                </span>
                {sideLabel(aPrefix, t(PLANET_NAMES[a.planet]), t)}
              </td>
              <td>{t(ASPECT_NAMES[a.type])}</td>
              <td>
                <span className={styles.tableGlyph} aria-hidden="true">
                  {ANGLE_GLYPH_LABELS[a.target]}
                </span>
                {sideLabel(bPrefix, t(ANGLE_NAMES[a.target]), t)}
              </td>
              <td>{a.orb.toFixed(1)}°</td>
              {motion &&
                motionCell(motion, motionKey(a.planet, a.target, a.type), t)}
            </tr>
          ))}
          {declinationAspects.map((a, i) => (
            <tr key={`dec-${a.a}-${a.b}-${a.type}-${i}`}>
              <td>
                <span className={styles.tableGlyph} aria-hidden="true">
                  {PLANET_GLYPH_CHARS[a.a] + "︎"}
                </span>
                {sideLabel(aPrefix, t(PLANET_NAMES[a.a]), t)}
              </td>
              <td>{t(DECLINATION_ASPECT_NAMES[a.type])}</td>
              <td>
                <span className={styles.tableGlyph} aria-hidden="true">
                  {PLANET_GLYPH_CHARS[a.b] + "︎"}
                </span>
                {sideLabel(bPrefix, t(PLANET_NAMES[a.b]), t)}
              </td>
              <td>{a.orb.toFixed(1)}°</td>
              {motion && <td>—</td>}
            </tr>
          ))}
          {antisciaContacts.map((a, i) => (
            <tr key={`ant-${a.a}-${a.b}-${a.type}-${i}`}>
              <td>
                <span className={styles.tableGlyph} aria-hidden="true">
                  {PLANET_GLYPH_CHARS[a.a] + "︎"}
                </span>
                {sideLabel(aPrefix, t(PLANET_NAMES[a.a]), t)}
              </td>
              <td>{t(ANTISCIA_NAMES[a.type])}</td>
              <td>
                <span className={styles.tableGlyph} aria-hidden="true">
                  {PLANET_GLYPH_CHARS[a.b] + "︎"}
                </span>
                {sideLabel(bPrefix, t(PLANET_NAMES[a.b]), t)}
              </td>
              <td>{a.orb.toFixed(1)}°</td>
              {motion && <td>—</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
