"use client";

import type { CrossAspect } from "@astralsync/astro-core";
import type { WheelChart } from "@/lib/view-types";
import {
  ASPECT_NAMES,
  PLANET_NAMES,
  SIGN_NAMES,
  formatDegreeInSign,
} from "@/components/format";
import UncertaintyBadge from "@/components/chart/UncertaintyBadge";
import { qualifiedName } from "@/components/chart/ChartTables";
import { useT } from "@/components/i18n/useT";
import styles from "@/components/chart/chart.module.css";
import type { RingBodies } from "./TransitWheel";
import type { TransitSelection } from "./transitSelection";

/**
 * Detail card for the hovered/pinned transit-wheel selection — the transit
 * counterpart of SynastryDetail (which is typed to synastry sides). Works
 * for both consumers of the two-ring wheel: live transits and progressions.
 */
export default function TransitDetail({
  chart,
  transits,
  aspects,
  selection,
  pinned,
  bodyLabel,
}: {
  chart: WheelChart;
  transits: RingBodies;
  aspects: CrossAspect[];
  selection: TransitSelection;
  pinned: TransitSelection;
  bodyLabel: string;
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
    const onOuter = selection.ring === "outer";
    const p = (onOuter ? transits.placements : chart.placements).find(
      (pl) => pl.planet === selection.planet,
    )!;
    const moonUncertainty =
      !onOuter && p.planet === "moon"
        ? chart.uncertainties.find((u) => u.field === "moon_sign")
        : undefined;
    const involved = aspects.filter((c) =>
      onOuter ? c.a === p.planet : c.b === p.planet,
    );
    return (
      <aside className={styles.detail} aria-live="polite">
        <h3 className={styles.detailTitle}>
          {onOuter
            ? qualifiedName(bodyLabel, t(PLANET_NAMES[p.planet]), t.lang)
            : t("Natal {planet}", { planet: t(PLANET_NAMES[p.planet]) })}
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
              <dt>{onOuter ? t("Natal house") : t("House")}</dt>
              <dd>{p.house}</dd>
            </>
          )}
          <dt>{t("Longitude")}</dt>
          <dd>{p.longitude.toFixed(2)}°</dd>
        </dl>
        {involved.length > 0 && (
          <>
            <h4 className={styles.detailSub}>{t("Cross aspects")}</h4>
            <ul className={styles.detailAspects}>
              {involved.map((c, i) => (
                <li key={`${c.a}-${c.b}-${c.type}-${i}`}>
                  {t("{aspect} {planet}", {
                    aspect: t(ASPECT_NAMES[c.type]),
                    planet: onOuter
                      ? t("natal {planet}", { planet: t(PLANET_NAMES[c.b]) })
                      : qualifiedName(bodyLabel.toLowerCase(), t(PLANET_NAMES[c.a]), t.lang),
                  })}{" "}
                  <span className={styles.orb}>
                    {t("orb {orb}°", { orb: c.orb.toFixed(1) })}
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

  const c = aspects[selection.index];
  if (!c) return null;
  return (
    <aside className={styles.detail} aria-live="polite">
      <h3 className={styles.detailTitle}>
        {t("{prefix} {a} {aspect} natal {b}", {
          prefix: bodyLabel,
          a: t(PLANET_NAMES[c.a]),
          aspect: t(ASPECT_NAMES[c.type]).toLowerCase(),
          b: t(PLANET_NAMES[c.b]),
        })}
      </h3>
      <dl className={styles.detailList}>
        <dt>{t("Exact angle")}</dt>
        <dd>{c.angle}°</dd>
        <dt>{t("Orb")}</dt>
        <dd>{t("{orb}° from exact", { orb: c.orb.toFixed(1) })}</dd>
      </dl>
      {!pinned && (
        <p className={styles.detailHint}>{t("Click to pin this selection.")}</p>
      )}
    </aside>
  );
}
