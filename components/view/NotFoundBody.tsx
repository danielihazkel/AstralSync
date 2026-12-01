"use client";

import Link from "next/link";
import { useT } from "@/components/i18n/useT";

/** app/not-found.tsx's content — a client island so it follows the UI
 *  language while the route keeps its static metadata. */
export default function NotFoundBody() {
  const t = useT();
  return (
    <>
      <h1>{t("Nothing here")}</h1>
      <p style={{ color: "var(--text-muted)", margin: "0.75rem 0" }}>
        {t(
          "That page doesn’t exist. Search — the magnifier at the top, or Ctrl+K — finds every page and profile.",
        )}
      </p>
      <p>
        <Link href="/profiles">{t("Back to profiles")}</Link> ·{" "}
        <Link href="/chart">{t("Sky now")}</Link> ·{" "}
        <Link href="/calendar">{t("Calendar")}</Link>
      </p>
    </>
  );
}
