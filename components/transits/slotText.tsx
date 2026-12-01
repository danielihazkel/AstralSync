import { Fragment, type ReactNode } from "react";

/**
 * Splicing React nodes (glyph spans, links) into a translated sentence
 * without fixing its word order: pass `slotVars("a", "b")` as the t() vars
 * for the slots, then hand the translated text to `withSlots` with the node
 * for each slot. Hebrew and English keep their own order around the nodes.
 *
 *   withSlots(t("{a} enters {sign}", { sign, ...slotVars("a") }), { a: <Glyph… /> })
 */

const MARK = "\u0001";

export function slotVars(...names: string[]): Record<string, string> {
  return Object.fromEntries(names.map((n) => [n, `${MARK}${n}${MARK}`]));
}

export function withSlots(
  text: string,
  nodes: Record<string, ReactNode>,
): ReactNode {
  const parts = text.split(new RegExp(`${MARK}(\\w+)${MARK}`));
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 0 ? (
          part
        ) : (
          <Fragment key={i}>{nodes[part]}</Fragment>
        ),
      )}
    </>
  );
}
