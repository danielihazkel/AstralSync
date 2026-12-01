"use client";

import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import { useT } from "@/components/i18n/useT";
import { ViewRefreshProvider, type ViewState } from "./useView";

/**
 * The frame every client-rendered page shares: loading, not-found and
 * error states (what loading.tsx / not-found.tsx / error.tsx did for the
 * server pages), the refresh context, and the browser-tab title that
 * generateMetadata used to set.
 */
export default function ViewShell<T>({
  state,
  refresh,
  loadingText,
  notFound,
  title,
  children,
}: {
  state: ViewState<T>;
  refresh: () => Promise<void>;
  loadingText?: string;
  notFound?: ReactNode;
  /** Page title (the layout's "%s · AstralSync" template is applied here). */
  title?: (data: T) => string | null;
  children: (data: T) => ReactNode;
}) {
  const t = useT();
  const pageTitle = state.kind === "data" && title ? title(state.data) : null;
  useEffect(() => {
    if (pageTitle) document.title = `${pageTitle} · AstralSync`;
  }, [pageTitle]);

  if (state.kind === "loading") {
    return (
      <main aria-busy="true">
        <p style={{ color: "var(--text-muted)" }}>{loadingText ?? t("Loading…")}</p>
      </main>
    );
  }
  if (state.kind === "notFound") {
    return (
      notFound ?? (
        <main>
          <h1>{t("Nothing here")}</h1>
          <p style={{ color: "var(--text-muted)", margin: "0.75rem 0" }}>
            {t("That page doesn’t exist — it may have been deleted.")}
          </p>
          <Link href="/profiles">{t("Back to profiles")}</Link>
        </main>
      )
    );
  }
  if (state.kind === "error") {
    return (
      <main>
        <h1>{t("Something went wrong")}</h1>
        <p style={{ color: "var(--text-muted)", margin: "0.75rem 0" }}>
          {state.status !== undefined
            ? t("The page failed to load ({status}).", { status: state.status })
            : t("The page failed to load.")}
        </p>
        <button type="button" onClick={() => void refresh()}>
          {t("Try again")}
        </button>
      </main>
    );
  }
  return (
    <ViewRefreshProvider refresh={refresh}>
      {children(state.data)}
    </ViewRefreshProvider>
  );
}
