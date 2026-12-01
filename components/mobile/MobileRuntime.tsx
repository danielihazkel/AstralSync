"use client";

import { useEffect, useState, type ReactNode } from "react";
import { IS_MOBILE_BUILD, startMobileRuntime } from "@/lib/mobile/runtimeEntry";

/**
 * Layout gate for the offline Android build: holds the app until the
 * in-page API and the content bundle are ready (a fraction of a second),
 * so no page fetches `/api/*` before it can be answered. On the web build
 * it renders its children straight away.
 */
export default function MobileRuntime({ children }: { children: ReactNode }) {
  const [state, setState] = useState<"starting" | "ready" | "failed">(
    IS_MOBILE_BUILD ? "starting" : "ready",
  );

  useEffect(() => {
    if (!IS_MOBILE_BUILD) return;
    let cancelled = false;
    startMobileRuntime().then(
      () => !cancelled && setState("ready"),
      (e) => {
        console.error("Mobile runtime failed to start", e);
        if (!cancelled) setState("failed");
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  if (state === "ready") return <>{children}</>;
  if (state === "failed") {
    return (
      <main>
        <p>AstralSync couldn&rsquo;t start. Close the app and open it again.</p>
      </main>
    );
  }
  return (
    <main aria-busy="true">
      <p style={{ color: "var(--text-muted)" }}>✶</p>
    </main>
  );
}
