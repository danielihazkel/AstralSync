"use client";

import { useT } from "@/components/i18n/useT";

/**
 * The root layout itself failed. This replaces the whole document, and the
 * global stylesheet and theme do not reach it, so it carries its own small
 * palette — the dark theme's colours, following the OS scheme for light.
 */
export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const t = useT();
  return (
    <html lang={t.lang} dir={t.lang === "he" ? "rtl" : "ltr"}>
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          fontFamily: "system-ui, sans-serif",
          background: "Canvas",
          color: "CanvasText",
          colorScheme: "dark light",
        }}
      >
        <title>{t("AstralSync — something went wrong")}</title>
        <main style={{ maxWidth: "40rem", margin: "0 auto", padding: "3rem 1.5rem" }}>
          <h1 style={{ fontSize: "1.5rem" }}>{t("AstralSync could not load")}</h1>
          <p style={{ opacity: 0.75, margin: "0.75rem 0 1.5rem" }}>
            {t("The app hit an error before it could draw the page.")}
            {error.digest && <> {t("Reference {digest}.", { digest: error.digest })}</>}{" "}
            {t("Your data is untouched.")}
          </p>
          <button onClick={retry} style={{ font: "inherit", padding: "0.5rem 1rem" }}>
            {t("Try again")}
          </button>
        </main>
      </body>
    </html>
  );
}
