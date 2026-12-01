"use client";

import { useState } from "react";
import { useT } from "@/components/i18n/useT";
import { printPage } from "./printPage";

/** Opens the print dialog — "Save as PDF" is the export path (printPage
 *  picks the browser's or the phone's). The owner hides it under
 *  `@media print`. */
export default function PrintButton({ className }: { className?: string }) {
  const t = useT();
  const [failed, setFailed] = useState(false);
  return (
    <>
      <button
        className={className}
        onClick={() => {
          setFailed(false);
          printPage(document.title || "AstralSync").catch(() => setFailed(true));
        }}
      >
        {t("Print / save as PDF")}
      </button>
      {failed && <span role="status"> {t("Printing isn't available on this device.")}</span>}
    </>
  );
}
