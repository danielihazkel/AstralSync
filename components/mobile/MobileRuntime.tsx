"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useT } from "@/components/i18n/useT";
import { saveFile } from "@/components/saveFile";
import {
  IS_MOBILE_BUILD,
  damagedStoreData,
  isStoreCorrupt,
  startMobileRuntime,
  startWithEmptyStore,
} from "@/lib/mobile/runtimeEntry";

type State = "starting" | "ready" | "failed" | "damaged";

/** This screen shows before any page (and its stylesheet modules) exists. */
const buttonStyle = {
  font: "inherit",
  color: "var(--text)",
  background: "var(--surface)",
  border: "1px solid var(--border-strong)",
  borderRadius: "var(--radius)",
  padding: "0.6rem 1rem",
  cursor: "pointer",
} as const;

/**
 * Layout gate for the offline Android build: holds the app until the
 * in-page API, the content bundle and the saved data are ready (a fraction
 * of a second), so no page fetches `/api/*` before it can be answered. On
 * the web build it renders its children straight away.
 *
 * If the saved data cannot be read, nothing is overwritten: the user is
 * offered a copy of the damaged file and the choice to start empty (and
 * then restore a backup from Settings).
 */
export default function MobileRuntime({ children }: { children: ReactNode }) {
  const t = useT();
  const [state, setState] = useState<State>(IS_MOBILE_BUILD ? "starting" : "ready");
  const [attempt, setAttempt] = useState(0);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!IS_MOBILE_BUILD) return;
    let cancelled = false;
    startMobileRuntime().then(
      () => !cancelled && setState("ready"),
      (e) => {
        console.error("Mobile runtime failed to start", e);
        if (!cancelled) setState(isStoreCorrupt(e) ? "damaged" : "failed");
      },
    );
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  if (state === "ready") return <>{children}</>;

  if (state === "damaged") {
    const saveCopy = async () => {
      const raw = damagedStoreData();
      if (raw === null) return;
      setBusy(true);
      try {
        const result = await saveFile(
          new Blob([raw], { type: "application/json;charset=utf-8" }),
          "astralsync-damaged-data.json",
        );
        if (result === "saved") setSaved(true);
      } catch (e) {
        console.error("Saving the damaged data failed", e);
      } finally {
        setBusy(false);
      }
    };
    const startEmpty = async () => {
      setBusy(true);
      try {
        await startWithEmptyStore();
        setState("starting");
        setAttempt((n) => n + 1);
      } finally {
        setBusy(false);
      }
    };
    return (
      <main>
        <h1>{t("AstralSync can’t read its saved data")}</h1>
        <p style={{ margin: "0.75rem 0" }}>
          {t(
            "The data saved on this phone is damaged. Nothing has been changed or deleted.",
          )}
        </p>
        <p style={{ margin: "0.75rem 0", color: "var(--text-muted)" }}>
          {t(
            "Save a copy of the damaged file first — it may still be repairable. Then start empty and restore your latest backup from Settings → Your data. A weekly copy may also be waiting in Documents/AstralSync on this phone.",
          )}
        </p>
        <p style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", marginTop: "1.25rem" }}>
          <button
            type="button"
            style={{ ...buttonStyle, borderColor: "var(--accent)" }}
            onClick={() => void saveCopy()}
            disabled={busy}
          >
            {saved ? t("Copy saved — save another") : t("Save a copy of the damaged file")}
          </button>
          <button
            type="button"
            style={buttonStyle}
            onClick={() => void startEmpty()}
            disabled={busy}
          >
            {t("Start empty")}
          </button>
        </p>
      </main>
    );
  }

  if (state === "failed") {
    return (
      <main>
        <p>{t("AstralSync couldn’t start. Close the app and open it again.")}</p>
      </main>
    );
  }
  return (
    <main aria-busy="true">
      <p style={{ color: "var(--text-muted)" }}>✶</p>
    </main>
  );
}
