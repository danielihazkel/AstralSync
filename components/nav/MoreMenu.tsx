"use client";

import Link from "next/link";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { useT } from "@/components/i18n/useT";
import { MORE_LINKS } from "@/lib/navSections";
import styles from "./MoreMenu.module.css";

/**
 * The More page's body: a tall, thumb-sized row per destination, then the
 * theme switch (on a phone the header has no room for it).
 */
export default function MoreMenu() {
  const t = useT();
  return (
    <>
      <h1>{t("More")}</h1>
      <p className={styles.lead}>{t("Everything that has no tab of its own.")}</p>
      <ul className={styles.list}>
        {MORE_LINKS.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className={styles.row}>
              <span className={styles.label}>{t(l.label)}</span>
              <span className={styles.hint}>{t(l.hint)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className={styles.appearance}>
        <span>{t("Appearance")}</span> <ThemeToggle />
      </p>
    </>
  );
}
