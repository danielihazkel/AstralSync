"use client";

import { useT } from "@/components/i18n/useT";
import { OPEN_PALETTE_EVENT } from "@/lib/shortcuts";

/**
 * Opens the command palette — the same search Ctrl+K opens, for hands
 * without a keyboard. GlobalShortcuts owns the palette and listens for the
 * event; this button only asks.
 */
export default function SearchButton() {
  const t = useT();
  return (
    <button
      type="button"
      className="siteSearch"
      onClick={() => window.dispatchEvent(new Event(OPEN_PALETTE_EVENT))}
      aria-label={t("Search pages and profiles")}
      title={t("Search pages and profiles")}
    >
      <svg
        viewBox="0 0 24 24"
        width="20"
        height="20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        aria-hidden="true"
        focusable="false"
      >
        <circle cx="10.5" cy="10.5" r="6" />
        <path d="M15 15l5 5" />
      </svg>
    </button>
  );
}
