"use client";

import type { WheelChart } from "@/lib/view-types";
import { useT } from "@/components/i18n/useT";
import { SIGN_NAMES } from "@/components/format";
import { SIGN_GLYPH_CHARS } from "@/components/chart/glyphs";
import UncertaintyBadge from "@/components/chart/UncertaintyBadge";
import styles from "./profile.module.css";

/** Sun, Moon, Rising — prominently, with Rising gracefully omitted on solar
 *  charts and uncertainty badges when the birth time is approximate. */
export default function BigThree({ chart }: { chart: WheelChart }) {
  const t = useT();
  const { sun, moon, ascendant } = chart.bigThree;
  const moonUncertainty = chart.uncertainties.find(
    (u) => u.field === "moon_sign",
  );
  const ascUncertainty = chart.uncertainties.find(
    (u) => u.field === "ascendant",
  );

  return (
    <section className={styles.bigThree} aria-label={t("Big Three")}>
      <div className={styles.bigThreeCard}>
        <span className={styles.bigThreeLabel}>{t("Sun")}</span>
        <span className={styles.bigThreeSign}>
          <span className={styles.bigThreeGlyph} aria-hidden="true">
            {SIGN_GLYPH_CHARS[sun] + "\uFE0E"}
          </span>
          {t(SIGN_NAMES[sun])}
        </span>
      </div>
      <div className={styles.bigThreeCard}>
        <span className={styles.bigThreeLabel}>{t("Moon")}</span>
        <span className={styles.bigThreeSign}>
          <span className={styles.bigThreeGlyph} aria-hidden="true">
            {SIGN_GLYPH_CHARS[moon] + "\uFE0E"}
          </span>
          {t(SIGN_NAMES[moon])}
          {moonUncertainty && (
            <UncertaintyBadge reason={moonUncertainty.reason} />
          )}
        </span>
      </div>
      <div className={styles.bigThreeCard}>
        <span className={styles.bigThreeLabel}>{t("Rising")}</span>
        {ascendant ? (
          <span className={styles.bigThreeSign}>
            <span className={styles.bigThreeGlyph} aria-hidden="true">
              {SIGN_GLYPH_CHARS[ascendant] + "\uFE0E"}
            </span>
            {t(SIGN_NAMES[ascendant])}
            {ascUncertainty && (
              <UncertaintyBadge reason={ascUncertainty.reason} />
            )}
          </span>
        ) : (
          <span className={styles.bigThreeSign}>
            —{" "}
            <span className={styles.bigThreeNote}>
              {t("needs a birth time")}
            </span>
          </span>
        )}
      </div>
    </section>
  );
}
