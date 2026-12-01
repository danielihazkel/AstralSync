"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { decodeView } from "@/lib/viewCodec";

/** Window event that re-loads every mounted view. */
export const VIEW_REFRESH_EVENT = "astralsync:viewrefresh";

export type ViewState<T> =
  | { kind: "loading" }
  | { kind: "notFound" }
  /** `status`: the HTTP status when the view route answered with one. */
  | { kind: "error"; message: string; status?: number }
  | { kind: "data"; data: T };

/**
 * Load a page's props from its view route (app/api/views/**). Pages are
 * client-rendered so the same build runs from a static export inside the
 * Android app, where `/api/*` is answered in-process. `refresh()` replaces
 * what `router.refresh()` did for server pages: it re-fetches the view and
 * keeps the old data on screen until the new data arrives.
 *
 * `url === null` means the page's own parameters are invalid: not found.
 */
export function useView<T>(url: string | null): {
  state: ViewState<T>;
  refresh: () => Promise<void>;
} {
  const [state, setState] = useState<ViewState<T>>({ kind: "loading" });
  const latest = useRef(0);

  const load = useCallback(
    async (showLoading: boolean) => {
      const ticket = ++latest.current;
      if (url === null) {
        setState({ kind: "notFound" });
        return;
      }
      if (showLoading) setState({ kind: "loading" });
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (ticket !== latest.current) return;
        if (res.status === 404 || res.status === 400) {
          setState({ kind: "notFound" });
          return;
        }
        if (!res.ok) {
          setState({
            kind: "error",
            message: `The page failed to load (${res.status}).`,
            status: res.status,
          });
          return;
        }
        const data = decodeView<T>(await res.text());
        if (ticket === latest.current) setState({ kind: "data", data });
      } catch {
        if (ticket === latest.current) {
          setState({ kind: "error", message: "The page failed to load." });
        }
      }
    },
    [url],
  );

  useEffect(() => {
    void load(true);
  }, [load]);

  // Components outside any page (the layout's undo toast) ask every
  // mounted view to re-load.
  useEffect(() => {
    const onRefresh = () => void load(false);
    window.addEventListener(VIEW_REFRESH_EVENT, onRefresh);
    return () => window.removeEventListener(VIEW_REFRESH_EVENT, onRefresh);
  }, [load]);

  const refresh = useCallback(() => load(false), [load]);
  return { state, refresh };
}

const ViewRefreshContext = createContext<(() => Promise<void>) | null>(null);

/** Lets components deep in a client-rendered page re-load its view. */
export function ViewRefreshProvider({
  refresh,
  children,
}: {
  refresh: () => Promise<void>;
  children: ReactNode;
}) {
  return (
    <ViewRefreshContext.Provider value={refresh}>
      {children}
    </ViewRefreshContext.Provider>
  );
}

/**
 * The drop-in for `router.refresh()`: re-loads the enclosing page's view;
 * outside one, re-loads every mounted view (and the router, for any
 * remaining server-rendered segment).
 */
export function useRefreshView(): () => void {
  const refresh = useContext(ViewRefreshContext);
  const router = useRouter();
  return useCallback(() => {
    if (refresh) {
      void refresh();
      return;
    }
    window.dispatchEvent(new Event(VIEW_REFRESH_EVENT));
    router.refresh();
  }, [refresh, router]);
}
