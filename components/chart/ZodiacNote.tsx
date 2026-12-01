"use client";

import type { Ayanamsa, NakshatraLord } from "@astralsync/astro-core";
import { ANGLE_NAMES, PLANET_NAMES, formatDegreeInSign } from "@/components/format";
import { useT } from "@/components/i18n/useT";
import type { NakshatraRow, ZodiacSettings } from "@/lib/zodiac";
import { PLANET_GLYPH_CHARS } from "./glyphs";
import styles from "./chart.module.css";

export const AYANAMSA_NAMES: Record<Ayanamsa, string> = {
  lahiri: "Lahiri",
  fagan_bradley: "Fagan–Bradley",
  krishnamurti: "Krishnamurti (KP)",
};

/** The nine nakshatra lords: seven planets and the nodes by their Indian names. */
const LORD_NAMES: Record<NakshatraLord, string> = {
  ketu: "Ketu",
  venus: "Venus",
  sun: "Sun",
  moon: "Moon",
  mars: "Mars",
  rahu: "Rahu",
  jupiter: "Jupiter",
  saturn: "Saturn",
  mercury: "Mercury",
};

/**
 * Says which zodiac a tab is in — shown only while the sidereal zodiac is
 * switched on, so a tropical installation never sees it. On the tabs that
 * follow the setting it names the ayanamsa; on the ones that do not
 * (`tropical`) it says so, because a transit read against the wrong zodiac
 * is worse than no transit.
 */
export function ZodiacNote({
  zodiac,
  tropical = false,
}: {
  zodiac?: ZodiacSettings;
  tropical?: boolean;
}) {
  const t = useT();
  if (!zodiac || zodiac.zodiac !== "sidereal") return null;
  return (
    <p className={styles.zodiacNote}>
      {tropical
        ? t(
            "This tab is reckoned in the tropical zodiac; the sidereal setting applies to the Chart and Reading tabs.",
          )
        : t("Sidereal zodiac, {ayanamsa} ayanamsa — signs and degrees are counted from the stars.", {
            ayanamsa: t(AYANAMSA_NAMES[zodiac.ayanamsa]),
          })}
    </p>
  );
}

/** The nakshatra, pada and lord of each planet and the Ascendant. */
export function NakshatraTable({ rows }: { rows: NakshatraRow[] }) {
  const t = useT();
  if (rows.length === 0) return null;
  return (
    <section aria-label={t("Nakshatras")}>
      <h3 className={styles.detailSub}>{t("Nakshatras")}</h3>
      <div className="tableWrap">
        <table className={styles.table} aria-label={t("Nakshatras")}>
          <thead>
            <tr>
              <th scope="col">{t("Body")}</th>
              <th scope="col">{t("Nakshatra")}</th>
              <th scope="col">{t("Pada")}</th>
              <th scope="col">{t("Lord")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.body}>
                <td>
                  {r.body !== "ascendant" && (
                    <span className={styles.tableGlyph} aria-hidden="true">
                      {PLANET_GLYPH_CHARS[r.body] + "︎"}
                    </span>
                  )}
                  {r.body === "ascendant" ? t(ANGLE_NAMES.ascendant) : t(PLANET_NAMES[r.body])}
                </td>
                <td>
                  {t(r.placement.nakshatra.name)}{" "}
                  <span className={styles.orb}>{formatDegreeInSign(r.placement.degreeIn)}</span>
                </td>
                <td>{r.placement.pada}</td>
                <td>{t(LORD_NAMES[r.placement.nakshatra.lord])}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={styles.detailHint}>
        {t(
          "The 27 lunar mansions of the sidereal zodiac, 13°20′ each, in four quarters (padas). The Moon’s is the one the tradition reads first.",
        )}
      </p>
    </section>
  );
}
