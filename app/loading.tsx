"use client";

import { useT } from "@/components/i18n/useT";

export default function Loading() {
  const t = useT();
  return (
    <main aria-busy="true">
      <p style={{ color: "var(--text-muted)" }}>{t("Loading…")}</p>
    </main>
  );
}
