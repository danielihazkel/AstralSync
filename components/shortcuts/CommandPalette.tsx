"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  filterCommands,
  paletteCommands,
  type PaletteCommand,
} from "@/lib/shortcuts";
import { useT } from "@/components/i18n/useT";
import styles from "./shortcuts.module.css";

/**
 * The command palette (Ctrl+K, or the header's search button): pages, the current profile's tabs, and every saved
 * profile, filtered as you type. Profiles are fetched on each open (best
 * effort — offline still lists the static pages).
 */
export default function CommandPalette({
  open,
  path,
  onClose,
}: {
  open: boolean;
  path: string;
  onClose: () => void;
}) {
  const t = useT();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [profiles, setProfiles] = useState<
    Array<{ id: number; displayName: string }>
  >([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActive(0);
    inputRef.current?.focus();
    // Refetched on every open: the palette lives in the root layout and
    // never remounts, so a once-only fetch went stale after a create,
    // rename or trash. The last list shows until the fresh one lands.
    let cancelled = false;
    fetch("/api/profiles?limit=200")
      .then((res) => (res.ok ? res.json() : null))
      .then((body: { profiles?: Array<{ id: number; displayName: string }> } | null) => {
        if (!cancelled && body?.profiles) {
          setProfiles(
            body.profiles.map((p) => ({ id: p.id, displayName: p.displayName })),
          );
        }
      })
      .catch(() => {
        // Offline — the static pages (and the last list) still work.
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open) return null;

  // Labels are shown — and filtered — in the UI language; profile names
  // are the user's own text and stay as typed.
  const commands = paletteCommands(path, profiles).map((c) => ({
    ...c,
    label:
      c.group === "Profiles"
        ? c.label
        : c.tab
          ? t("{tab} tab", { tab: t(c.tab) })
          : t(c.label),
  }));
  const items = filterCommands(commands, query);
  const activeIndex = Math.min(active, Math.max(0, items.length - 1));

  function run(item: PaletteCommand) {
    onClose();
    router.push(item.href);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (a + 1) % Math.max(1, items.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a - 1 + Math.max(1, items.length)) % Math.max(1, items.length));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const item = items[activeIndex];
      if (item) run(item);
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  }

  const rows = items.map((item, i) => ({
    item,
    index: i,
    header: i === 0 || items[i - 1].group !== item.group ? item.group : null,
  }));

  return (
    <>
      <div className={styles.backdrop} onClick={onClose} aria-hidden="true" />
      <div
        className={styles.palette}
        role="dialog"
        aria-modal="true"
        aria-label={t("Command palette")}
      >
        <div className={styles.inputRow}>
          <input
            ref={inputRef}
            className={styles.input}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            placeholder={t("Jump to a page, tab or profile…")}
            aria-label={t("Command palette search")}
          />
          {/* Phones only (shortcuts.module.css): no Esc key to press. */}
          <button type="button" className={styles.closeSheet} onClick={onClose}>
            {t("Close")}
          </button>
        </div>
        {items.length === 0 ? (
          <p className={styles.noMatch}>
            {t("Nothing matches “{query}”.", { query: query.trim() })}
          </p>
        ) : (
          <ul className={styles.list} role="listbox">
            {rows.map(({ item, index, header }) => (
              <React.Fragment key={`${item.group}-${item.href}-${item.label}`}>
                {header !== null && (
                  <li className={styles.group} role="presentation">
                    {t(header)}
                  </li>
                )}
                <li
                  role="option"
                  aria-selected={index === activeIndex}
                  onMouseEnter={() => setActive(index)}
                >
                  <button
                    type="button"
                    tabIndex={-1}
                    className={
                      index === activeIndex
                        ? `${styles.item} ${styles.itemActive}`
                        : styles.item
                    }
                    onClick={() => run(item)}
                  >
                    {item.label}
                  </button>
                </li>
              </React.Fragment>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
