"use client";

import type { AngleAspect, CrossAspect, Placement } from "@astralsync/astro-core";
import { transitAngleAspectKey, transitAspectKey } from "@/lib/contentKeys";
import {
  ANGLE_NAMES,
  ASPECT_NAMES,
  PLANET_NAMES,
  SIGN_NAMES,
  formatDegreeInSign,
} from "@/components/format";
import { PLANET_GLYPH_CHARS } from "@/components/chart/glyphs";
import UncertaintyBadge from "@/components/chart/UncertaintyBadge";
import Markdown from "@/components/Markdown";
import { useT } from "@/components/i18n/useT";
import { slotVars, withSlots } from "./slotText";
import styles from "./transits.module.css";

/**
 * The transit view's tabular halves, shared by the Transits tab (now) and
 * the Journal tab (an arbitrary pinned date) — the panels own their section
 * headings and date wording; these render the data.
 */

export type TransitProse = Record<string, { title: string; bodyMd: string }>;

export function TransitPositionsTable({
  placements,
  showHouses,
  positionHeader,
  houseHeader,
  moonUncertain = false,
  moonReason,
}: {
  placements: Placement[];
  showHouses: boolean;
  positionHeader?: string;
  houseHeader?: string;
  moonUncertain?: boolean;
  moonReason?: string;
}) {
  const t = useT();
  return (
    <div className="tableWrap">
    <table className={styles.table}>
      <thead>
        <tr>
          <th scope="col">{t("Planet")}</th>
          <th scope="col">{positionHeader ?? t("Position")}</th>
          {showHouses && (
            <th scope="col">{houseHeader ?? t("Natal house")}</th>
          )}
        </tr>
      </thead>
      <tbody>
        {placements.map((p) => (
          <tr key={p.planet}>
            <td>
              <span className={styles.glyph} aria-hidden="true">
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
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  );
}

export function TransitAspectList({
  aspects,
  prose,
  moonUncertain,
  moonReason,
  emptyText,
  angleAspects = [],
}: {
  /** `applying` rides on live transit reads; stored journal skies predate
   *  it and simply render no motion note. */
  aspects: (CrossAspect & { applying?: boolean })[];
  prose: TransitProse | undefined;
  moonUncertain: boolean;
  moonReason: string;
  emptyText: string;
  /** Transiting planets vs the natal ASC/MC — live reads only. */
  angleAspects?: (AngleAspect & { applying?: boolean })[];
}) {
  const t = useT();
  if (aspects.length === 0 && angleAspects.length === 0) {
    return <p className={styles.muted}>{emptyText}</p>;
  }
  const motionNote = (applying: boolean | undefined) =>
    applying === undefined ? null : (
      <span className={styles.orb}>
        {" "}
        · {applying ? t("applying") : t("separating")}
      </span>
    );
  return (
    <ul className={styles.aspectList}>
      {aspects.map((c, i) => {
        const entry = prose?.[transitAspectKey(c.a, c.b, c.type)];
        return (
          <li key={`${c.a}-${c.b}-${c.type}-${i}`}>
            <span className={styles.glyph} aria-hidden="true">
              {PLANET_GLYPH_CHARS[c.a] + "︎"}
            </span>
            {withSlots(
              t("Transiting {a} {aspect} natal {b}", {
                a: t(PLANET_NAMES[c.a]),
                aspect: t(ASPECT_NAMES[c.type]).toLowerCase(),
                ...slotVars("b"),
              }),
              {
                b: (
                  <>
                    <span className={styles.glyph} aria-hidden="true">
                      {PLANET_GLYPH_CHARS[c.b] + "︎"}
                    </span>
                    {t(PLANET_NAMES[c.b])}
                  </>
                ),
              },
            )}
            <span className={styles.orb}>
              {" "}
              {t("orb {orb}°", { orb: c.orb.toFixed(1) })}
            </span>
            {motionNote(c.applying)}
            {c.b === "moon" && moonUncertain && (
              <UncertaintyBadge reason={moonReason} />
            )}
            {entry && (
              <div className={styles.prose}>
                <Markdown md={entry.bodyMd} />
              </div>
            )}
          </li>
        );
      })}
      {angleAspects.map((a, i) => {
        const entry = prose?.[transitAngleAspectKey(a.planet, a.target, a.type)];
        return (
          <li key={`${a.planet}-${a.target}-${a.type}-${i}`}>
            <span className={styles.glyph} aria-hidden="true">
              {PLANET_GLYPH_CHARS[a.planet] + "︎"}
            </span>
            {t("Transiting {a} {aspect} natal {b}", {
              a: t(PLANET_NAMES[a.planet]),
              aspect: t(ASPECT_NAMES[a.type]).toLowerCase(),
              b: t(ANGLE_NAMES[a.target]),
            })}
            <span className={styles.orb}>
              {" "}
              {t("orb {orb}°", { orb: a.orb.toFixed(1) })}
            </span>
            {motionNote(a.applying)}
            {entry && (
              <div className={styles.prose}>
                <Markdown md={entry.bodyMd} />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
