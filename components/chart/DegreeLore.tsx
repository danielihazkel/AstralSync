"use client";

import {
  CLASSICAL_PLANETS,
  type ClassicalPlanet,
  type DegreeLords,
  type EssentialDignities,
  type FixedStarContact,
  type PointName,
} from "@astralsync/astro-core";
import {
  ANGLE_NAMES,
  PLANET_NAMES,
  POINT_NAMES,
  SIGN_NAMES,
  formatDegreeInSign,
} from "@/components/format";
import { useT } from "@/components/i18n/useT";
import type { DegreeLore, StarTarget } from "@/lib/degreeLore";
import type { TFunction } from "@/lib/i18n/translate";
import { PLANET_GLYPH_CHARS } from "./glyphs";
import styles from "./chart.module.css";

/**
 * The degree's own lore, drawn two ways: rows for the wheel's detail card
 * (one placement), and the classical table of essential dignities with the
 * chart's fixed stars under it (the Table view).
 */

/** "+7" / "−5", wrapped in a left-to-right isolate: inside Hebrew text a
 *  bare "−5" is laid out as "5−". */
function signed(n: number): string {
  const text = n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0";
  return `\u2066${text}\u2069`;
}

function targetName(target: StarTarget, t: TFunction): string {
  if (target === "ascendant" || target === "mc") return t(ANGLE_NAMES[target]);
  if (target in PLANET_NAMES) return t(PLANET_NAMES[target as ClassicalPlanet]);
  return t(POINT_NAMES[target as PointName]);
}

/** "Domicile, Own term" — every dignity and debility a planet holds. */
export function dignityLabels(d: EssentialDignities, t: TFunction): string[] {
  const out: string[] = [];
  if (d.domicile) out.push(t("Domicile"));
  if (d.exaltation) out.push(t("Exaltation"));
  if (d.triplicity !== null && d.inSect !== false) out.push(t("Triplicity"));
  if (d.term) out.push(t("Own term"));
  if (d.face) out.push(t("Own face"));
  if (d.detriment) out.push(t("Detriment"));
  if (d.fall) out.push(t("Fall"));
  if (d.peregrine) out.push(t("Peregrine"));
  return out;
}

function starList(stars: FixedStarContact<StarTarget>[], t: TFunction): string {
  return stars
    .map((s) => `${t(s.star.name)} (${formatDegreeInSign(s.orb)})`)
    .join(", ");
}

/** Detail-card rows for one planet or point: its dignities and score (the
 *  seven classical planets), the term and decan of its degree, its stars. */
export function DegreeRows({
  lore,
  target,
}: {
  lore: DegreeLore;
  target: StarTarget;
}) {
  const t = useT();
  const lords: DegreeLords | undefined =
    target === "ascendant" || target === "mc" ? undefined : lore.lords[target];
  const full = target in PLANET_NAMES ? lore.dignities[target as ClassicalPlanet] : undefined;
  const stars = lore.stars.filter((s) => s.target === target);
  return (
    <>
      {full && (
        <>
          <dt>{t("Dignities")}</dt>
          <dd>
            {dignityLabels(full, t).join(", ")}{" "}
            <span className={styles.orb}>
              {t("score {score}", { score: signed(full.score) })}
            </span>
          </dd>
        </>
      )}
      {lords && (
        <>
          <dt>{t("Term")}</dt>
          <dd>
            {t(PLANET_NAMES[lords.term.ruler])}{" "}
            <span className={styles.orb} dir="ltr">
              {lords.term.start}°–{lords.term.end}°
            </span>
          </dd>
          <dt>{t("Decan")}</dt>
          <dd>
            {t("{n} of {sign}, the face of {planet}", {
              n: lords.decan.index,
              sign: t(SIGN_NAMES[lords.sign]),
              planet: t(PLANET_NAMES[lords.decan.ruler]),
            })}
          </dd>
        </>
      )}
      {stars.length > 0 && (
        <>
          <dt>{t("Fixed stars")}</dt>
          <dd>{starList(stars, t)}</dd>
        </>
      )}
    </>
  );
}

/** A lord's name, set strong where the planet is its own lord. */
function Lord({
  lord,
  of,
  t,
}: {
  lord: ClassicalPlanet | null;
  of: ClassicalPlanet;
  t: TFunction;
}) {
  if (lord === null) return <>—</>;
  const name = t(PLANET_NAMES[lord]);
  return lord === of ? <strong>{name}</strong> : <>{name}</>;
}

/**
 * The table of essential dignities: for each classical planet, who rules
 * the degree it stands on by domicile, exaltation, triplicity, term and
 * face — strong where it is the planet itself — and the customary score.
 * Under it, the fixed stars conjunct anything in the chart.
 */
export function DignityTable({ lore }: { lore: DegreeLore }) {
  const t = useT();
  const rows = CLASSICAL_PLANETS.filter((p) => lore.dignities[p] && lore.lords[p]);
  if (rows.length === 0 && lore.stars.length === 0) return null;
  const roles =
    lore.isDay === null
      ? (["day", "night", "participating"] as const)
      : ([lore.isDay ? "day" : "night", "participating"] as const);
  return (
    <>
      {rows.length > 0 && (
        <>
          <h4 className={styles.detailSub}>{t("Essential dignities")}</h4>
          <div className="tableWrap">
            <table
              className={`${styles.table} ${styles.dignityTable}`}
              aria-label={t("Essential dignities")}
            >
              <thead>
                <tr>
                  <th scope="col">{t("Planet")}</th>
                  <th scope="col">{t("Domicile")}</th>
                  <th scope="col">{t("Exaltation")}</th>
                  <th scope="col">{t("Triplicity")}</th>
                  <th scope="col">{t("Term")}</th>
                  <th scope="col">{t("Face")}</th>
                  <th scope="col">{t("Score")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((planet) => {
                  const lords = lore.lords[planet]!;
                  const full = lore.dignities[planet]!;
                  return (
                    <tr key={planet}>
                      <td>
                        <span className={styles.tableGlyph} aria-hidden="true">
                          {PLANET_GLYPH_CHARS[planet] + "︎"}
                        </span>
                        {t(PLANET_NAMES[planet])}
                      </td>
                      <td>
                        <Lord lord={lords.domicile} of={planet} t={t} />
                      </td>
                      <td>
                        <Lord lord={lords.exaltation} of={planet} t={t} />
                      </td>
                      <td>
                        {roles.map((role, i) => (
                          <span key={role}>
                            {i > 0 && ", "}
                            <Lord lord={lords.triplicity[role]} of={planet} t={t} />
                          </span>
                        ))}
                      </td>
                      <td>
                        <Lord lord={lords.term.ruler} of={planet} t={t} />
                      </td>
                      <td>
                        <Lord lord={lords.decan.ruler} of={planet} t={t} />
                      </td>
                      <td>
                        {signed(full.score)}
                        {full.peregrine && (
                          <span className={styles.orb}> {t("Peregrine")}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className={styles.detailHint}>
            {lore.isDay === null
              ? t(
                  "Each cell names the lord of the planet’s degree; bold where the planet is its own lord. Without a birth time the chart’s sect is unknown, so all three triplicity lords are listed.",
                )
              : lore.isDay
                ? t(
                    "Each cell names the lord of the planet’s degree; bold where the planet is its own lord. A day chart: the triplicity column lists the day lord and the participating lord.",
                  )
                : t(
                    "Each cell names the lord of the planet’s degree; bold where the planet is its own lord. A night chart: the triplicity column lists the night lord and the participating lord.",
                  )}
          </p>
        </>
      )}
      {lore.stars.length > 0 && (
        <>
          <h4 className={styles.detailSub}>{t("Fixed stars")}</h4>
          <ul className={styles.detailAspects}>
            {lore.stars.map((s) => (
              <li key={`${s.target}-${s.star.id}`}>
                {t("{star} on {target}", {
                  star: t(s.star.name),
                  target: targetName(s.target, t),
                })}{" "}
                <span className={styles.orb}>
                  {s.star.bayer} · {t("orb {orb}", { orb: formatDegreeInSign(s.orb) })}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
