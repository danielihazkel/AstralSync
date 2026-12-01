"use client";

import { useEffect, useRef } from "react";
import { pushBackDismiss } from "@/lib/backStack";

/**
 * While `open`, the Android Back button closes this overlay instead of
 * leaving the page (lib/backStack.ts). Harmless on the web, where nothing
 * consults the stack.
 */
export function useBackDismiss(open: boolean, close: () => void): void {
  const latest = useRef(close);
  useEffect(() => {
    latest.current = close;
  });
  useEffect(() => {
    if (!open) return;
    return pushBackDismiss(() => latest.current());
  }, [open]);
}
