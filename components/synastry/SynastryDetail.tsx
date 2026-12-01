"use client";

import type { CrossAspect, Planet } from "@astralsync/astro-core";
import type { SynastrySide } from "@/lib/synastry";
import {
  ASPECT_NAMES,
  formatDegreeInSign,
  ordinalHouse,
  PLANET_NAMES,
  SIGN_NAMES,
} from "@/components/format";
import UncertaintyBadge from "@/components/chart/UncertaintyBadge";
import { useT } from "@/components/i18n/useT";
import styles from "@/components/chart/chart.module.css";

export type SynastrySelection =
  | { kind: "planet"; side: "a" | "b"; planet: Planet }
  | { kind: "aspect"; index: number }
  | null;

/** Detail card for the hovered/pinned bi-wheel selection — the synastry
 *  counterpart of PlacementDetail, side-aware and overlay-aware. */
export default function SynastryDetail({
  a,
  b,
  aspects,
  selection,
  pinned,
}: {
  a: SynastrySide;
  b: SynastrySide;
  aspects: CrossAspect[];
  selection: SynastrySelection;
  pinned: SynastrySelection;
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
    const side = selection.side === "a" ? a : b;
    const other = selection.side === "a" ? b : a;
    const p = side.chart.placements.find(
      (pl) => pl.planet === selection.planet,
    )!;
    const overlayHouse =
      side.overlayPlacements.find((pl) => pl.planet === selection.planet)
        ?.house ?? null;
    const moonUncertainty =
      p.planet === "moon"
        ? side.chart.uncertainties.find((u) => u.field === "moon_sign")
        : undefined;
    const involved = aspects.filter((c) =>
      selection.side === "a" ? c.a === p.planet : c.b === p.planet,
    );
    return (
      <aside className={styles.detail} aria-live="polite">
        <h3 className={styles.detailTitle}>
          {t("{name}’s {planet}", {
            name: side.displayName,
            planet: t(PLANET_NAMES[p.planet]),
          })}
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
              <dt>{t("Own house")}</dt>
              <dd>{p.house}</dd>
            </>
          )}
          {overlayHouse !== null && (
            <>
              <dt>{t("Overlay")}</dt>
              <dd>
                {t("In {name}’s {house} house", {
                  name: other.displayName,
                  house: ordinalHouse(overlayHouse, t.lang),
                })}
              </dd>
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
                  {t("{aspect} {name}’s {planet}", {
                    aspect: t(ASPECT_NAMES[c.type]),
                    name: other.displayName,
                    planet: t(PLANET_NAMES[selection.side === "a" ? c.b : c.a]),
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
        {t("{owner}’s {planet} {aspect} {host}’s {target}", {
          owner: a.displayName,
          planet: t(PLANET_NAMES[c.a]),
          aspect: t(ASPECT_NAMES[c.type]).toLowerCase(),
          host: b.displayName,
          target: t(PLANET_NAMES[c.b]),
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
