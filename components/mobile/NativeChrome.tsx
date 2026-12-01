"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { dismissTop, hasBackDismiss, resolveBack } from "@/lib/backStack";
import { deepLinkHref, parseDeepLink } from "@/lib/deepLinks";
import { onNativeDigestTap } from "@/components/pwa/notifyPlatform";
import { AstralNative, isNativeApp } from "@/lib/native/astralNative";

const HEX = /^#[0-9a-f]{6}$/i;

/**
 * The Android shell's behaviour, mounted once in the layout. Renders
 * nothing and does nothing on the web.
 *
 *  - Back button: closes the top overlay, else goes back a page, else
 *    returns to the first screen, and from there puts the app in the
 *    background (lib/backStack.ts holds the policy).
 *  - System bars: painted from the page's own colours and re-painted when
 *    the theme changes, so the status and navigation bars belong to the app
 *    in light and dark alike instead of following the phone's setting.
 *  - Ways in from outside: a tapped notification opens the day it is
 *    about, and the app-icon shortcuts (`astralsync://…`, lib/deepLinks.ts)
 *    open their screen — whether the app was running or not.
 */
export default function NativeChrome() {
  const router = useRouter();

  useEffect(() => {
    if (!isNativeApp()) return;
    let cancelled = false;
    let remove: (() => void) | null = null;
    void import("@capacitor/app").then(async ({ App }) => {
      const handle = await App.addListener("backButton", ({ canGoBack }) => {
        const action = resolveBack({
          hasOverlay: hasBackDismiss(),
          canGoBack,
          path: window.location.pathname,
        });
        if (action === "dismiss") dismissTop();
        else if (action === "history") window.history.back();
        else if (action === "home") router.replace("/");
        else void App.minimizeApp();
      });
      if (cancelled) void handle.remove();
      else remove = () => void handle.remove();
    });
    return () => {
      cancelled = true;
      remove?.();
    };
  }, [router]);

  useEffect(() => {
    if (!isNativeApp()) return;
    let stopped = false;
    const removers: Array<() => void> = [];
    const keep = (remove: () => void) => {
      if (stopped) remove();
      else removers.push(remove);
    };

    // "Transits" needs the chart marked "this is me"; ask only then.
    async function open(url: string | null | undefined) {
      const target = parseDeepLink(url);
      if (target === null) return;
      let primaryId: number | null = null;
      if (target === "transits") {
        try {
          const res = await fetch("/api/profiles");
          const body = (await res.json()) as {
            profiles?: Array<{ id: number; isPrimary: boolean }>;
          };
          primaryId = body.profiles?.find((p) => p.isPrimary)?.id ?? null;
        } catch {
          // No list: the first screen it is.
        }
      }
      if (!stopped) router.push(deepLinkHref(target, primaryId));
    }

    void onNativeDigestTap((href) => router.push(href)).then(keep, () => {});
    void import("@capacitor/app").then(async ({ App }) => {
      const handle = await App.addListener("appUrlOpen", ({ url }) => void open(url));
      keep(() => void handle.remove());
      // Started by a shortcut: the URL that launched the app.
      const launch = await App.getLaunchUrl();
      void open(launch?.url);
    });
    return () => {
      stopped = true;
      for (const remove of removers) remove();
    };
  }, [router]);

  useEffect(() => {
    if (!isNativeApp()) return;
    const root = document.documentElement;
    async function paint() {
      const css = getComputedStyle(root);
      const status = css.getPropertyValue("--bg").trim();
      const navigation = css.getPropertyValue("--surface").trim();
      const light = root.dataset.theme === "light";
      try {
        const { SystemBars, SystemBarsStyle } = await import("@capacitor/core");
        // "Light" = dark icons for a light background, and the reverse.
        await SystemBars.setStyle({
          style: light ? SystemBarsStyle.Light : SystemBarsStyle.Dark,
        });
        if (HEX.test(status) && HEX.test(navigation)) {
          await AstralNative.setBarColors({ status, navigation });
        }
      } catch {
        // Cosmetic: a phone that refuses keeps its default bars.
      }
    }
    void paint();
    // ThemeScript, the toggle and Settings all set <html data-theme>.
    const observer = new MutationObserver(() => void paint());
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);

  return null;
}
