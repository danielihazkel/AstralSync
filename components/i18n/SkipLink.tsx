"use client";

import { useT } from "@/components/i18n/useT";

/** The layout's skip link — a client island so its text follows the UI
 *  language (app/layout.tsx stays a server module). */
export default function SkipLink() {
  const t = useT();
  return (
    <a href="#content" className="skipLink">
      {t("Skip to content")}
    </a>
  );
}
