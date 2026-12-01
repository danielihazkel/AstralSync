"use client";

import { useEffect, useState, type RefObject } from "react";
import { pngBlob, sanitizeFileName, svgBlob } from "./exportSvg";
import { saveFile } from "@/components/saveFile";
import { useT } from "@/components/i18n/useT";
import styles from "./chart.module.css";

function shareFileName(baseName: string): string {
  return `${sanitizeFileName(baseName)}.png`;
}

/** "Download SVG / PNG" row for any wheel that exposes its <svg> via a ref.
 *  Both go through saveFile: a download in a browser, the share sheet in
 *  the Android app. A separate Share button appears only where the Web
 *  Share API accepts files (mobile browsers and some desktop ones). */
export default function DownloadChartButton({
  svgRef,
  baseName,
}: {
  svgRef: RefObject<SVGSVGElement | null>;
  baseName: string;
}) {
  const t = useT();
  const [error, setError] = useState<string | null>(null);
  const [canShare, setCanShare] = useState(false);

  useEffect(() => {
    try {
      const probe = new File([""], "chart.png", { type: "image/png" });
      setCanShare(
        typeof navigator.share === "function" &&
          navigator.canShare?.({ files: [probe] }) === true,
      );
    } catch {
      // File constructor or canShare unavailable — keep the button hidden.
    }
  }, []);

  async function handle(kind: "svg" | "png") {
    const svg = svgRef.current;
    if (!svg) return;
    setError(null);
    try {
      const blob = kind === "svg" ? svgBlob(svg) : await pngBlob(svg);
      await saveFile(blob, `${baseName}.${kind}`);
    } catch {
      setError(t("Download failed — try the other format."));
    }
  }

  async function share() {
    const svg = svgRef.current;
    if (!svg) return;
    setError(null);
    try {
      const blob = await pngBlob(svg);
      const file = new File([blob], shareFileName(baseName), {
        type: "image/png",
      });
      await navigator.share({ files: [file], title: baseName });
    } catch (e) {
      // Closing the share sheet rejects with AbortError — not an error.
      if (e instanceof DOMException && e.name === "AbortError") return;
      setError(t("Sharing failed — download the PNG instead."));
    }
  }

  return (
    <p className={styles.downloadRow}>
      <span className={styles.downloadLabel}>{t("Download")}</span>
      <button className={styles.downloadButton} onClick={() => void handle("svg")}>
        SVG
      </button>
      <button className={styles.downloadButton} onClick={() => void handle("png")}>
        PNG
      </button>
      {canShare && (
        <button className={styles.downloadButton} onClick={() => void share()}>
          {t("Share")}
        </button>
      )}
      {error && <span className={styles.downloadError}>{error}</span>}
    </p>
  );
}
