"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/components/i18n/useT";
import { BOTTOM_TABS, bottomTabForPath, type BottomTabId } from "@/lib/navSections";

/** Drawn, not typed: symbol characters turn into colour emoji on Android. */
const ICONS: Record<BottomTabId, React.ReactNode> = {
  // A sun on the horizon.
  today: (
    <>
      <circle cx="12" cy="13" r="4" />
      <path d="M12 3.5v2.5M4.6 7.1l1.8 1.8M19.4 7.1l-1.8 1.8M2.5 14.5h2.5M19 14.5h2.5M4 20h16" />
    </>
  ),
  // A chart wheel: ring, hub and the horizon / meridian cross.
  profiles: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="2.6" />
      <path d="M3.5 12h5.9M14.6 12h5.9M12 3.5v5.9M12 14.6v5.9" />
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="5.5" width="16" height="14.5" rx="2" />
      <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
    </>
  ),
  // A notebook page with lines.
  journal: (
    <>
      <path d="M6.5 3.5h9.5a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H6.5z" />
      <path d="M6.5 3.5v17M10 8.5h5M10 12h5M10 15.5h3" />
    </>
  ),
  more: (
    <>
      <circle cx="5.5" cy="12" r="1.3" />
      <circle cx="12" cy="12" r="1.3" />
      <circle cx="18.5" cy="12" r="1.3" />
    </>
  ),
};

/**
 * The phone's navigation: five tabs fixed to the bottom edge, where a thumb
 * reaches. Shown at phone widths only (app/globals.css), on the web as well
 * as in the Android app. The lit tab is the section the page belongs to,
 * so it stays lit on inner pages (a profile's tabs, a calendar day).
 */
export default function BottomTabs() {
  const t = useT();
  const current = bottomTabForPath(usePathname() ?? "/");

  return (
    <nav className="bottomTabs" aria-label={t("Sections")}>
      {BOTTOM_TABS.map((tab) => (
        <Link
          key={tab.id}
          href={tab.href}
          className="bottomTab"
          aria-current={tab.id === current ? "page" : undefined}
        >
          <svg
            viewBox="0 0 24 24"
            width="24"
            height="24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            {ICONS[tab.id]}
          </svg>
          <span>{t(tab.label)}</span>
        </Link>
      ))}
    </nav>
  );
}
