"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { useT } from "@/components/i18n/useT";
import { NAV_LINKS, isCurrentSection } from "@/lib/navSections";

export { NAV_LINKS, isCurrentSection };

/**
 * The header navigation: every destination in a row, with the current
 * section marked. On a phone this row is hidden and the bottom tab bar
 * (BottomTabs) takes over — it used to collapse behind a Menu button.
 */
export default function SiteNav() {
  const t = useT();
  const path = usePathname() ?? "/";

  return (
    <nav className="siteNav" aria-label={t("Main")}>
      <div className="siteNavLinks">
        {NAV_LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-current={isCurrentSection(l.href, path) ? "page" : undefined}
          >
            {t(l.label)}
          </Link>
        ))}
        <ThemeToggle />
      </div>
    </nav>
  );
}
