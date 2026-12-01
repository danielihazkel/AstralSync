"use client";

import { useT } from "@/components/i18n/useT";

/** Triggers the browser print dialog — "Save as PDF" is the export path.
 *  The owner hides it under `@media print`. */
export default function PrintButton({ className }: { className?: string }) {
  const t = useT();
  return (
    <button className={className} onClick={() => window.print()}>
      {t("Print / save as PDF")}
    </button>
  );
}
