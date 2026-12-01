"use client";

import Link from "next/link";
import { useT } from "@/components/i18n/useT";

/** The offline fallback page's text (app/offline/page.tsx keeps its static
 *  metadata; this island follows the UI language). */
export default function OfflineNotice() {
  const t = useT();
  return (
    <>
      <h1
        style={{
          fontFamily: "var(--font-display)",
          color: "var(--heading)",
          marginBottom: "0.75rem",
        }}
      >
        {t("You’re offline")}
      </h1>
      <p style={{ color: "var(--text-muted)", maxWidth: "28rem", margin: "0 auto" }}>
        {t(
          "This page hasn’t been loaded yet, but previously viewed profiles and charts are still available.",
        )}
      </p>
      <p style={{ marginTop: "1.5rem" }}>
        <Link href="/" style={{ color: "var(--accent)" }}>
          {t("Back to your profiles")}
        </Link>
      </p>
    </>
  );
}
