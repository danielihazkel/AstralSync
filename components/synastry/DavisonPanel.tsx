"use client";

import { type Aspect } from "@astralsync/astro-core";
import type { DavisonView } from "@/lib/synastry";
import { natalAspectKey } from "@/lib/contentKeys";
import { ASPECT_NAMES, PLANET_NAMES } from "@/components/format";
import ChartWheel from "@/components/chart/LazyChartWheel";
import Markdown from "@/components/Markdown";
import type { AspectProse } from "./CrossAspectList";
import RelationshipSignProse from "./RelationshipSignProse";
import { useT } from "@/components/i18n/useT";
import { formatDateTime } from "@/lib/i18n/format";
import type { UiLanguage } from "@/lib/appSettingsMeta";
import type { TFunction } from "@/lib/i18n/translate";
import styles from "./synastry.module.css";

function coord(value: number, positive: string, negative: string): string {
  return `${Math.abs(value).toFixed(1)}°${value >= 0 ? positive : negative}`;
}

function latitude(value: number, t: TFunction): string {
  return coord(value, t("N"), t("S"));
}

function longitude(value: number, t: TFunction): string {
  return coord(value, t("E"), t("W"));
}

/** The midpoint moment in its own local civil time — the zone resolves
 *  offline from the midpoint coordinates, falling back to UTC when the
 *  point lands where no zone is defined (open ocean). */
function midpointMoment(
  midpoint: DavisonView["midpoint"],
  lang: UiLanguage,
): string {
  const zone = midpoint.zone;
  const formatted = formatDateTime(lang, midpoint.utc, {
    timeZone: zone,
    dateStyle: "long",
    timeStyle: "short",
  });
  return `${formatted} (${zone.replace(/_/g, " ")})`;
}

/**
 * The Davison section of the synastry page: a real chart cast for the
 * midpoint of the two birth moments at the midpoint of the two birthplaces.
 * Where the composite averages positions (and so has no houses or moment),
 * the Davison is an actual sky — houses, angles and retrogrades included —
 * read like a natal chart of the relationship. Server component.
 */
export default function DavisonPanel({
  davison,
  aName,
  bName,
  prose,
  signProse = {},
}: {
  davison: DavisonView;
  aName: string;
  bName: string;
  prose: Record<string, AspectProse>;
  /** composite_in_sign entries, re-labeled for the Davison register. */
  signProse?: Record<string, AspectProse>;
}) {
  const t = useT();
  const { chart, midpoint } = davison;
  const sorted: Aspect[] = [...chart.aspects].sort((x, y) => x.orb - y.orb);

  return (
    <section aria-label={t("Davison chart")}>
      <h2 className={styles.sectionTitle}>{t("Davison chart")}</h2>
      <p className={styles.muted}>
        {t(
          "The real sky halfway between {a} and {b}: cast for {moment} at {lat}, {lng} — the midpoint of the two births in time and place.",
          {
            a: aName,
            b: bName,
            moment: midpointMoment(midpoint, t.lang),
            lat: latitude(midpoint.latitude, t),
            lng: longitude(midpoint.longitude, t),
          },
        )}{" "}
        {chart.houses
          ? t(
              "Unlike the composite’s averaged positions, this moment actually occurred, so the chart has real houses, angles and retrogrades.",
            )
          : t(
              "Unlike the composite’s averaged positions, this moment actually occurred, so the chart has real placements and retrogrades.",
            )}
        {davison.eitherSolar &&
          ` ${t("One birth time is unknown, so the midpoint inherits a noon estimate and the chart is solar (no houses).")}`}
        {davison.moonUncertain &&
          ` ${t("The Davison Moon inherits a natal Moon-sign uncertainty.")}`}
      </p>

      <ChartWheel chart={chart} downloadName={`${aName} × ${bName} davison`} />

      <RelationshipSignProse
        label={t("Davison")}
        placements={chart.placements}
        prose={signProse}
      />

      {sorted.length > 0 && (
        <>
          <h3 className={styles.sectionTitle}>{t("Davison aspects")}</h3>
          <ul className={styles.aspectList}>
            {sorted.map((a) => {
              const entry = prose[natalAspectKey(a.a, a.b, a.type)];
              return (
                <li key={`${a.a}-${a.b}-${a.type}`}>
                  {t(PLANET_NAMES[a.a])} {t(ASPECT_NAMES[a.type]).toLowerCase()}{" "}
                  {t(PLANET_NAMES[a.b])}
                  <span className={styles.orb}>
                    {" "}
                    {t("orb {orb}°", { orb: a.orb.toFixed(1) })}
                  </span>
                  {entry && (
                    <div className={styles.prose}>
                      <p className={styles.muted}>
                        {t(
                          "Natal archetype for this pair — read it as the relationship’s own dynamic:",
                        )}
                      </p>
                      <Markdown md={entry.bodyMd} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
