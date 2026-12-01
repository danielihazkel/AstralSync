"use client";

import type {
  Planet,
  PlanetDeclination,
  PointName,
  PointPlacement,
} from "@astralsync/astro-core";
import type { DegreeLore } from "@/lib/degreeLore";
import type { ChartDignities } from "@/lib/dignityDisplay";
import type { WheelChart } from "@/lib/view-types";
import {
  ASPECT_NAMES,
  DIGNITY_NAMES,
  PLANET_NAMES,
  POINT_NAMES,
  SIGN_NAMES,
  SOLAR_CONDITION_NAMES,
  formatDeclination,
  formatDegreeInSign,
} from "@/components/format";
import { useT } from "@/components/i18n/useT";
import { DegreeRows } from "./DegreeLore";
import UncertaintyBadge from "./UncertaintyBadge";
import styles from "./chart.module.css";

export type Selection =
  | { kind: "planet"; planet: Planet }
  | { kind: "point"; point: PointName }
  | { kind: "aspect"; index: number }
  | null;

/** Detail card for the hovered/pinned wheel selection. */
export default function PlacementDetail({
  chart,
  points = [],
  selection,
  pinned,
  dignities,
  declinations,
  lore,
}: {
  chart: WheelChart;
  points?: PointPlacement[];
  selection: Selection;
  pinned: Selection;
  /** Read-time essential dignity + solar condition per planet. */
  dignities?: ChartDignities;
  /** Read-time declinations per planet (OOB noted). */
  declinations?: PlanetDeclination[];
  /** Read-time degree lore: lords of the degree, minor dignities, stars. */
  lore?: DegreeLore;
}) {
  const t = useT();
  if (!selection) {
    return (
      <aside className={styles.detail} aria-live="polite">
        <p className={styles.detailHint}>
          {t("Hover or tap a planet or aspect line to inspect it.")}
        </p>
      </aside>
    );
  }

  if (selection.kind === "planet") {
    const p = chart.placements.find((pl) => pl.planet === selection.planet)!;
    const moonUncertainty =
      p.planet === "moon"
        ? chart.uncertainties.find((u) => u.field === "moon_sign")
        : undefined;
    const aspects = chart.aspects.filter(
      (a) => a.a === p.planet || a.b === p.planet,
    );
    return (
      <aside className={styles.detail} aria-live="polite">
        <h3 className={styles.detailTitle}>
          {t(PLANET_NAMES[p.planet])}
          {p.retrograde && (
            <span className={styles.retroTag}> ℞ {t("retrograde")}</span>
          )}
        </h3>
        <dl className={styles.detailList}>
          <dt>{t("Position")}</dt>
          <dd>
            {formatDegreeInSign(p.degreeInSign)} {t(SIGN_NAMES[p.sign])}
            {moonUncertainty && (
              <UncertaintyBadge reason={moonUncertainty.reason} />
            )}
          </dd>
          {p.house !== null && (
            <>
              <dt>{t("House")}</dt>
              <dd>{p.house}</dd>
            </>
          )}
          {dignities?.[p.planet]?.dignity && !lore?.dignities[p.planet] && (
            <>
              <dt>{t("Dignity")}</dt>
              <dd>{t(DIGNITY_NAMES[dignities[p.planet]!.dignity!])}</dd>
            </>
          )}
          {dignities?.[p.planet]?.solar && (
            <>
              <dt>{t("Solar condition")}</dt>
              <dd>{t(SOLAR_CONDITION_NAMES[dignities[p.planet]!.solar!])}</dd>
            </>
          )}
          {(() => {
            const dec = declinations?.find((d) => d.planet === p.planet);
            if (!dec) return null;
            return (
              <>
                <dt>{t("Declination")}</dt>
                <dd>
                  {formatDeclination(dec.declination, t.lang)}
                  {dec.outOfBounds && ` · ${t("out of bounds")}`}
                </dd>
              </>
            );
          })()}
          {lore && <DegreeRows lore={lore} target={p.planet} />}
          <dt>{t("Longitude")}</dt>
          <dd>{p.longitude.toFixed(2)}°</dd>
        </dl>
        {aspects.length > 0 && (
          <>
            <h4 className={styles.detailSub}>{t("Aspects")}</h4>
            <ul className={styles.detailAspects}>
              {aspects.map((a) => (
                <li key={`${a.a}-${a.b}-${a.type}`}>
                  {t("{aspect} {planet}", {
                    aspect: t(ASPECT_NAMES[a.type]),
                    planet: t(PLANET_NAMES[a.a === p.planet ? a.b : a.a]),
                  })}{" "}
                  <span className={styles.orb}>
                    {t("orb {orb}°", { orb: a.orb.toFixed(1) })}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
        {!pinned && (
          <p className={styles.detailHint}>{t("Click to pin this selection.")}</p>
        )}
      </aside>
    );
  }

  if (selection.kind === "point") {
    const p = points.find((pt) => pt.point === selection.point);
    if (!p) return null;
    return (
      <aside className={styles.detail} aria-live="polite">
        <h3 className={styles.detailTitle}>
          {t(POINT_NAMES[p.point])}
          {p.retrograde && (
            <span className={styles.retroTag}> ℞ {t("retrograde")}</span>
          )}
        </h3>
        <dl className={styles.detailList}>
          <dt>{t("Position")}</dt>
          <dd>
            {formatDegreeInSign(p.degreeInSign)} {t(SIGN_NAMES[p.sign])}
          </dd>
          {p.house !== null && (
            <>
              <dt>{t("House")}</dt>
              <dd>{p.house}</dd>
            </>
          )}
          {lore && <DegreeRows lore={lore} target={p.point} />}
          <dt>{t("Longitude")}</dt>
          <dd>{p.longitude.toFixed(2)}°</dd>
        </dl>
        {!pinned && (
          <p className={styles.detailHint}>{t("Click to pin this selection.")}</p>
        )}
      </aside>
    );
  }

  const a = chart.aspects[selection.index];
  if (!a) return null;
  return (
    <aside className={styles.detail} aria-live="polite">
      <h3 className={styles.detailTitle}>
        {t("{a} {aspect} {b}", {
          a: t(PLANET_NAMES[a.a]),
          aspect: t(ASPECT_NAMES[a.type]).toLowerCase(),
          b: t(PLANET_NAMES[a.b]),
        })}
      </h3>
      <dl className={styles.detailList}>
        <dt>{t("Exact angle")}</dt>
        <dd>{a.angle}°</dd>
        <dt>{t("Orb")}</dt>
        <dd>{t("{orb}° from exact", { orb: a.orb.toFixed(1) })}</dd>
      </dl>
      {!pinned && (
        <p className={styles.detailHint}>{t("Click to pin this selection.")}</p>
      )}
    </aside>
  );
}
