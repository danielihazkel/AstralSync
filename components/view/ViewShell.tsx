"use client";

import Link from "next/link";
import { useEffect, type ReactNode } from "react";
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
  loadingText = "Loading…",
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
  const pageTitle = state.kind === "data" && title ? title(state.data) : null;
  useEffect(() => {
    if (pageTitle) document.title = `${pageTitle} · AstralSync`;
  }, [pageTitle]);

  if (state.kind === "loading") {
    return (
      <main aria-busy="true">
        <p style={{ color: "var(--text-muted)" }}>{loadingText}</p>
      </main>
    );
  }
  if (state.kind === "notFound") {
    return (
      notFound ?? (
        <main>
          <h1>Nothing here</h1>
          <p style={{ color: "var(--text-muted)", margin: "0.75rem 0" }}>
            That page doesn&rsquo;t exist — it may have been deleted.
          </p>
          <Link href="/">Back to profiles</Link>
        </main>
      )
    );
  }
  if (state.kind === "error") {
    return (
      <main>
        <h1>Something went wrong</h1>
        <p style={{ color: "var(--text-muted)", margin: "0.75rem 0" }}>
          {state.message}
        </p>
        <button type="button" onClick={() => void refresh()}>
          Try again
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
