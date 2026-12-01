"use client";

import Link from "next/link";
import { useT } from "@/components/i18n/useT";

/**
 * A route segment failed to render. `retry` re-fetches the segment from the
 * server before re-rendering — what a failed server read needs (`reset`
 * only re-renders what is already here). In production a server error's
 * message is a generic stand-in, so the digest is shown to match the log.
 */
export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const t = useT();
  return (
    <main>
      <h1>{t("Something went wrong")}</h1>
      <p style={{ color: "var(--text-muted)", margin: "0.75rem 0 1.5rem" }}>
        {error.message || t("An unexpected error occurred.")}
        {error.digest && <> {t("(reference {digest})", { digest: error.digest })}</>}
      </p>
      <button
        onClick={retry}
        style={{
          border: "1px solid var(--border-strong)",
          borderRadius: "var(--radius)",
          padding: "0.5rem 1rem",
          background: "var(--surface)",
        }}
      >
        {t("Try again")}
      </button>{" "}
      <Link href="/" style={{ marginLeft: "1rem" }}>
        {t("Back to profiles")}
      </Link>
    </main>
  );
}
