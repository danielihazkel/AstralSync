import type { Element, Modality } from "./dominance";
import { makeT, type TFunction } from "./i18n/translate";

/**
 * Template-synthesized reading: the intersection of a chart's dominant
 * element and modality with the Life Path number (PRD §3.4). Pure
 * composition over the `essence` lines of the resolved content entries plus
 * original connective copy that lives here — 4 × 3 × 13 combinations
 * without authoring each one. Deterministic by design so old snapshots
 * re-render identically.
 *
 * Grammar contract (enforced by the content lint test's README rules):
 * `essence` is a lowercase noun phrase that reads naturally after
 * "showing up as …" / "— …". The connective copy is translated like any UI
 * string (each sentence is a literal `t("…")`, so the Hebrew parity test
 * sees it); the Hebrew sentences set the essence off with a dash or colon,
 * so a Hebrew essence is a plain noun phrase too.
 */

export interface SynthesisElementInput {
  name: Element;
  title: string;
  essence: string;
}

export interface SynthesisModalityInput {
  name: Modality;
  title: string;
  essence: string;
}

export interface SynthesisLifePathInput {
  value: number;
  isMaster: boolean;
  title: string;
  essence: string;
}

/** The elemental opening, ending on the element entry's essence. */
function opener(t: TFunction, element: Element, essence: string): string {
  switch (element) {
    case "fire":
      return t(
        "Your chart runs hot — most of its weight sits in fire signs, showing up as {essence}.",
        { essence },
      );
    case "earth":
      return t(
        "Your chart is built on solid ground — the balance of its planets sit in earth signs, giving you {essence}.",
        { essence },
      );
    case "air":
      return t(
        "Your chart lives in motion — with its planets clustered in air signs, you lead with {essence}.",
        { essence },
      );
    case "water":
      return t(
        "Your chart runs deep — its planets gather in water signs, giving you {essence}.",
        { essence },
      );
  }
}

/** Connective copy weaving the dominant modality into the elemental
 *  opening, ending on the modality entry's essence. */
function weave(t: TFunction, modality: Modality, essence: string): string {
  switch (modality) {
    case "cardinal":
      return t(
        "Layered over that is a cardinal rhythm — this chart starts things — bringing {essence}.",
        { essence },
      );
    case "fixed":
      return t(
        "Layered over that is a fixed rhythm — this chart holds its ground — bringing {essence}.",
        { essence },
      );
    case "mutable":
      return t(
        "Layered over that is a mutable rhythm — this chart bends without breaking — bringing {essence}.",
        { essence },
      );
  }
}

/** The turn from the element to the Life Path entry. */
function bridge(t: TFunction, element: Element, title: string, essence: string): string {
  const vars = { title, essence };
  switch (element) {
    case "fire":
      return t(
        "Heat like that needs a direction, and your Life Path points one out: **{title}** — {essence}.",
        vars,
      );
    case "earth":
      return t(
        "Steadiness turns purposeful when it has a road, and your Life Path names it: **{title}** — {essence}.",
        vars,
      );
    case "air":
      return t(
        "All that mental motion wants an anchor, and your Life Path provides one: **{title}** — {essence}.",
        vars,
      );
    case "water":
      return t(
        "Feeling that strong needs a channel, and your Life Path carves one: **{title}** — {essence}.",
        vars,
      );
  }
}

function pairing(t: TFunction, element: Element): string {
  switch (element) {
    case "fire":
      return t(
        "Read the fire emphasis as your default weather and the path as the road it travels — the pairing is the point.",
      );
    case "earth":
      return t(
        "Read the earth emphasis as your default weather and the path as the road it travels — the pairing is the point.",
      );
    case "air":
      return t(
        "Read the air emphasis as your default weather and the path as the road it travels — the pairing is the point.",
      );
    case "water":
      return t(
        "Read the water emphasis as your default weather and the path as the road it travels — the pairing is the point.",
      );
  }
}

export function synthesizeReading(
  args: {
    element: SynthesisElementInput;
    /** Null when the modality entry is unauthored — the weave is skipped. */
    modality: SynthesisModalityInput | null;
    lifePath: SynthesisLifePathInput | null;
  },
  t: TFunction = makeT("en"),
): string {
  const { element, modality, lifePath } = args;
  const woven = modality ? ` ${weave(t, modality.name, modality.essence)}` : "";
  const opening = `${opener(t, element.name, element.essence)}${woven}`;

  if (!lifePath) {
    return `${opening} ${t(
      "With no Life Path on record, let the elemental balance carry this reading on its own.",
    )}`;
  }

  const closing = lifePath.isMaster
    ? t(
        "{value} is a master number: its themes arrive louder, mature later, and reward more deliberate handling than a single-digit path.",
        { value: lifePath.value },
      )
    : pairing(t, element.name);

  return [
    opening,
    `${bridge(t, element.name, lifePath.title, lifePath.essence)} ${closing}`,
  ].join("\n\n");
}
