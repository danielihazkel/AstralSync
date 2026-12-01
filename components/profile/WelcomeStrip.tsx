"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useT } from "@/components/i18n/useT";
import styles from "./profile.module.css";

/**
 * The one-time "what next" strip after the wizard creates a chart
 * (`?welcome=1`): the chart is what the page opens on, so point at the
 * three places a new user would not find by themselves. Dismissing drops
 * the parameter, so a reload or a bookmark never shows it again.
 */
export default function WelcomeStrip({ profileId }: { profileId: number }) {
  const t = useT();
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  if (params.get("welcome") !== "1") return null;

  const dismiss = () => {
    const next = new URLSearchParams(params.toString());
    next.delete("welcome");
    const q = next.toString();
    router.replace(q ? `${path}?${q}` : path, { scroll: false });
  };

  const tab = (slug: string) => `/profile?id=${profileId}&tab=${slug}`;
  return (
    <aside className={styles.welcome} aria-label={t("Your chart is ready")}>
      <p>
        <strong>{t("Your chart is ready.")}</strong> {t("Next:")}{" "}
        <Link href={tab("reading")}>{t("the Reading")}</Link>{" "}
        {t("puts it into words,")}{" "}
        <Link href={tab("transits")}>{t("Transits")}</Link>{" "}
        {t("shows what the sky is doing to it now, and")}{" "}
        <Link href={tab("forecast")}>{t("the Forecast")}</Link>{" "}
        {t(
          "looks at the week and month ahead. Search — the magnifier at the top, or Ctrl+K — finds everything else.",
        )}
      </p>
      <button type="button" onClick={dismiss} className={styles.welcomeDismiss}>
        {t("Got it")}
      </button>
    </aside>
  );
}
