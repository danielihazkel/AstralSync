"use client";

import type { LifePathResult } from "@astralsync/numero-core";
import { useT } from "@/components/i18n/useT";
import styles from "./numerology.module.css";

function Chain({ start, steps }: { start: number; steps: number[] }) {
  const chain = steps[0] === start ? steps : [start, ...steps];
  return <span className={styles.chain}>{chain.join(" → ")}</span>;
}

/** Three-cycles Life Path derivation: month, day, and year each reduce
 *  first, then their sum reduces — master numbers are never reduced. */
export default function LifePathDerivation({
  result,
}: {
  result: LifePathResult;
}) {
  const t = useT();
  return (
    <section className={styles.derivation}>
      <h3>{t("Life Path — how it was derived")}</h3>
      <div className="tableWrap">
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">{t("Cycle")}</th>
            <th scope="col">{t("Raw")}</th>
            <th scope="col">{t("Reduction")}</th>
          </tr>
        </thead>
        <tbody>
          {result.derivation.components.map((c) => (
            <tr key={c.part}>
              <th scope="row">{t(c.part)}</th>
              <td>{c.raw}</td>
              <td>
                <Chain start={c.raw} steps={c.steps} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      <p className={styles.totalRow}>
        {result.derivation.components.map((c) => c.reduced).join(" + ")} ={" "}
        {result.derivation.total},{" "}
        <Chain start={result.derivation.total} steps={result.derivation.steps} />
        {" "}→ <strong>{t("Life Path {value}", { value: result.value })}</strong>
        {result.isMaster && (
          <span className={styles.masterNote}>
            {" "}
            ({t("11, 22 and 33 are master numbers and are never reduced")})
          </span>
        )}
      </p>
    </section>
  );
}
