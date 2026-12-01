"use client";

import { useEffect } from "react";
import { useT } from "@/components/i18n/useT";

/**
 * The browser-tab title of a static page, in the interface language. A
 * page's `metadata.title` is fixed at build time (and stays English, for the
 * first paint and for a page with scripts off); this replaces it once the
 * language is known. Pages that load a view set their title in ViewShell
 * instead.
 *
 * `title` is an English UI key that already has a translation — the
 * section names in lib/i18n/he.
 */
export default function PageTitle({ title }: { title: string }) {
  const t = useT();
  useEffect(() => {
    document.title = `${t(title)} · AstralSync`;
  }, [t, title]);
  return null;
}
