"use client";

import Link from "next/link";
import type { NumeroView } from "@/lib/view-types";
import { toNumeroDerivation } from "@/lib/view-types";
import Markdown from "@/components/Markdown";
import LifePathDerivation from "./LifePathDerivation";
import NameDerivation from "./NameDerivation";
import NumerologyCycles, { type CyclesProse } from "./NumerologyCycles";
import { useT } from "@/components/i18n/useT";
import styles from "./numerology.module.css";

export interface NumeroProseEntry {
  title: string;
  bodyMd: string;
}

/** Interpretation prose resolved server-side (the content loader reads disk). */
export interface NumeroProse {
  lifePath: NumeroProseEntry | null;
  destiny: NumeroProseEntry | null;
  soulUrge: NumeroProseEntry | null;
  cycles: CyclesProse;
}

/**
 * Numerology view with the full "show your work" derivation (PRD §3.3) —
 * rendered entirely from the stored `derivationJson` snapshot.
 */
export default function NumerologyPanel({
  numero,
  prose,
  profileId,
  birthDate,
}: {
  numero: NumeroView;
  prose: NumeroProse;
  profileId: number;
  /** Civil "YYYY-MM-DD" — the cycles' input. */
  birthDate: string;
}) {
  const t = useT();
  const derivation = toNumeroDerivation(numero);
  const isGematria = numero.system === "gematria";
  // Both-names case only: for Hebrew-only profiles the primary destiny IS
  // the gematria result, so a second card would be a duplicate.
  const hebrewDestiny = isGematria ? null : (derivation.hebrewDestiny ?? null);

  return (
    <div className={styles.panel}>
      <div className={styles.numberCards}>
        <div className={styles.numberCard}>
          <span className={styles.numberLabel}>{t("Life Path")}</span>
          <span className={styles.numberValue}>
            {numero.lifePath}
            {numero.isMasterLifePath && (
              <span className={styles.masterBadge}>{t("master number")}</span>
            )}
          </span>
        </div>
        {numero.destiny !== null && (
          <div className={styles.numberCard}>
            <span className={styles.numberLabel}>
              {t("Destiny / Expression")}
              {isGematria && ` (${t("gematria")})`}
            </span>
            <span className={styles.numberValue}>
              {numero.destiny}
              {derivation.destiny?.isMaster && (
                <span className={styles.masterBadge}>{t("master number")}</span>
              )}
            </span>
          </div>
        )}
        {numero.soulUrge !== null && (
          <div className={styles.numberCard}>
            <span className={styles.numberLabel}>{t("Soul Urge")}</span>
            <span className={styles.numberValue}>
              {numero.soulUrge}
              {derivation.soulUrge?.isMaster && (
                <span className={styles.masterBadge}>{t("master number")}</span>
              )}
            </span>
          </div>
        )}
        {hebrewDestiny && (
          <div className={styles.numberCard}>
            <span className={styles.numberLabel}>{t("Destiny (gematria)")}</span>
            <span className={styles.numberValue}>
              {hebrewDestiny.value}
              {hebrewDestiny.isMaster && (
                <span className={styles.masterBadge}>{t("master number")}</span>
              )}
            </span>
          </div>
        )}
      </div>

      <LifePathDerivation result={derivation.lifePath} />

      {derivation.destiny && (
        <NameDerivation
          title={
            isGematria
              ? t("Destiny — Hebrew gematria, letter by letter")
              : t("Destiny / Expression — every letter")
          }
          result={derivation.destiny}
        />
      )}
      {derivation.soulUrge && (
        <NameDerivation
          title={t("Soul Urge — vowels only")}
          result={derivation.soulUrge}
        />
      )}
      {hebrewDestiny && (
        <NameDerivation
          title={t("Destiny — Hebrew gematria, letter by letter")}
          result={hebrewDestiny}
        />
      )}

      {prose.lifePath && (
        <section className={styles.derivation} aria-label={prose.lifePath.title}>
          <h3>{prose.lifePath.title}</h3>
          <Markdown md={prose.lifePath.bodyMd} />
        </section>
      )}
      {prose.destiny && (
        <section className={styles.derivation} aria-label={prose.destiny.title}>
          <h3>{prose.destiny.title}</h3>
          <Markdown md={prose.destiny.bodyMd} />
        </section>
      )}
      {prose.soulUrge && (
        <section className={styles.derivation} aria-label={prose.soulUrge.title}>
          <h3>{prose.soulUrge.title}</h3>
          <Markdown md={prose.soulUrge.bodyMd} />
        </section>
      )}

      {(isGematria || hebrewDestiny) && (
        <p className={styles.note}>
          {t(
            "Soul Urge is not offered for Hebrew names: unvocalized Hebrew doesn't mark vowels, so a vowels-only number would be guesswork.",
          )}
        </p>
      )}

      <NumerologyCycles birthDate={birthDate} prose={prose.cycles} />

      {derivation.destiny === null && (
        <p className={styles.note}>
          {t(
            "No birth name on this profile — the Life Path number comes from the birth date alone.",
          )}{" "}
          <Link href={`/profile/edit?id=${profileId}`}>
            {t("Add the full birth name")}
          </Link>{" "}
          {t("to unlock the Destiny and Soul Urge numbers.")}
        </p>
      )}
    </div>
  );
}
