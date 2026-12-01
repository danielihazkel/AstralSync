"use client";

import type { ChartStats as ChartStatsData } from "@/lib/chartStats";
import type { ChartShapeType } from "@/lib/chartStats";
import type { ChartStatsProse, EntryProse } from "@/lib/content";
import type { Element, Modality } from "@/lib/dominance";
import Markdown from "@/components/Markdown";
import { useT } from "@/components/i18n/useT";
import type { TFunction } from "@/lib/i18n/translate";
import { ordinalHouse, PLANET_NAMES, SIGN_NAMES } from "@/components/format";
import { PLANET_GLYPH_CHARS } from "./glyphs";
import styles from "./chart.module.css";

const SHAPE_LABELS: Record<ChartShapeType, string> = {
  bundle: "Bundle",
  bowl: "Bowl",
  bucket: "Bucket",
  locomotive: "Locomotive",
  seesaw: "Seesaw",
  splay: "Splay",
  splash: "Splash",
};

const SHAPE_COPY: Record<ChartShapeType, string> = {
  bundle:
    "All ten planets within a third of the wheel — concentrated, specialised, self-contained.",
  bowl:
    "Everything in one half of the wheel — a life lived from one side, always aware of the empty half it faces.",
  bucket:
    "A bowl with one planet alone opposite — the handle channels the whole chart's energy into a single outlet.",
  locomotive:
    "Two-thirds occupied, one-third empty — driven, with the leading planet as the engine pulling the rest.",
  seesaw:
    "Two groups facing each other — a life of balancing acts, seeing both sides, weighing and re-weighing.",
  splay:
    "Three or more distinct clumps — strong individual interests that resist being organised into one line.",
  splash:
    "Spread around the whole wheel — wide-ranging, many-sided, at the risk of scattering.",
};

/** The "lacks" phrases, one literal key each (word order differs in Hebrew). */
function missingElement(e: Element, t: TFunction): string {
  switch (e) {
    case "fire":
      return t("no fire");
    case "earth":
      return t("no earth");
    case "air":
      return t("no air");
    case "water":
      return t("no water");
  }
}

function weakElement(e: Element, t: TFunction): string {
  switch (e) {
    case "fire":
      return t("only one planet in fire");
    case "earth":
      return t("only one planet in earth");
    case "air":
      return t("only one planet in air");
    case "water":
      return t("only one planet in water");
  }
}

function missingModality(m: Modality, t: TFunction): string {
  switch (m) {
    case "cardinal":
      return t("no cardinal");
    case "fixed":
      return t("no fixed");
    case "mutable":
      return t("no mutable");
  }
}

function weakModality(m: Modality, t: TFunction): string {
  switch (m) {
    case "cardinal":
      return t("only one cardinal planet");
    case "fixed":
      return t("only one fixed planet");
    case "mutable":
      return t("only one mutable planet");
  }
}

function eastWestLabel(side: "east" | "west", n: number, t: TFunction): string {
  return side === "east"
    ? t("Eastern ({n} of 10)", { n })
    : t("Western ({n} of 10)", { n });
}

function northSouthLabel(
  side: "north" | "south",
  n: number,
  t: TFunction,
): string {
  return side === "north"
    ? t("Northern ({n} of 10)", { n })
    : t("Southern ({n} of 10)", { n });
}

function Glyph({ planet }: { planet: keyof typeof PLANET_GLYPH_CHARS }) {
  return (
    <span className={styles.patternGlyph} aria-hidden="true">
      {PLANET_GLYPH_CHARS[planet] + "︎"}
    </span>
  );
}

/**
 * Whole-chart statistics under the wheel: Jones shape, hemisphere
 * emphasis, missing/weak elements and modalities, the dispositor tree and
 * the house rulers. Computed server-side at read time (lib/chartStats.ts);
 * solar charts get the shape and balances only.
 */
/** An authored entry, folded under the one-line summary it expands. */
function MoreProse({ entry }: { entry?: EntryProse }) {
  if (!entry) return null;
  return (
    <details className={styles.patternMore}>
      <summary>{entry.title}</summary>
      <Markdown md={entry.bodyMd} />
    </details>
  );
}

export default function ChartStats({
  stats,
  prose,
}: {
  stats: ChartStatsData;
  /** Authored prose (lib/content resolveChartStatsProse); omitted, the
   *  card keeps its one-line summaries. */
  prose?: ChartStatsProse;
}) {
  const t = useT();
  const { shape, hemispheres, elements, modalities, dispositors, houseRulers } =
    stats;
  const lacks = [
    ...elements.missing.map((e) => missingElement(e, t)),
    ...elements.weak.map((e) => weakElement(e, t)),
    ...modalities.missing.map((m) => missingModality(m, t)),
    ...modalities.weak.map((m) => weakModality(m, t)),
  ];

  return (
    <section
      className={styles.patterns}
      aria-label={t("Chart shape and balance")}
    >
      <h3 className={styles.patternsTitle}>{t("Shape & balance")}</h3>
      <ul className={styles.patternList}>
        <li>
          <p className={styles.patternHead}>
            <strong>{t(SHAPE_LABELS[shape.type])}</strong>
            {shape.type === "bucket" && shape.handle && (
              <>
                {" — "}
                {t("handle")}{" "}
                <Glyph planet={shape.handle} />
                {t(PLANET_NAMES[shape.handle])}
              </>
            )}
            {(shape.type === "bowl" || shape.type === "locomotive") &&
              shape.leading && (
                <>
                  {" — "}
                  {t("led by")}{" "}
                  <Glyph planet={shape.leading} />
                  {t(PLANET_NAMES[shape.leading])}
                </>
              )}
            <span className={styles.orb}>
              {" "}
              {t("(largest empty arc {deg}°)", {
                deg: Math.round(shape.largestGap),
              })}
            </span>
          </p>
          <p className={styles.patternCopy}>{t(SHAPE_COPY[shape.type])}</p>
          <MoreProse entry={prose?.shape} />
        </li>

        {hemispheres && (
          <li>
            <p className={styles.patternHead}>
              <strong>{t("Hemispheres")}</strong>
              {" — "}
              {hemispheres.eastWest
                ? eastWestLabel(
                    hemispheres.eastWest,
                    hemispheres.eastWest === "east"
                      ? hemispheres.east
                      : hemispheres.west,
                    t,
                  )
                : t("East and West balanced")}
              {" · "}
              {hemispheres.northSouth
                ? northSouthLabel(
                    hemispheres.northSouth,
                    hemispheres.northSouth === "north"
                      ? hemispheres.north
                      : hemispheres.south,
                    t,
                  )
                : t("above and below the horizon balanced")}
            </p>
            <p className={styles.patternCopy}>
              {t(
                "East (houses 10–3) leans toward self-direction, West (4–9) toward what others bring; North (1–6, below the horizon) toward the private life, South (7–12) toward the public one.",
              )}
            </p>
            {prose?.hemispheres.map((entry) => (
              <MoreProse key={entry.title} entry={entry} />
            ))}
          </li>
        )}

        <li>
          <p className={styles.patternHead}>
            <strong>{t("Balance")}</strong>
            {" — "}
            {lacks.length === 0
              ? t("every element and modality has at least two planets")
              : lacks.join(", ")}
          </p>
          <p className={styles.patternCopy}>
            {t(
              "A missing element or mode is felt as a hunger — sought in others, in work, in place — as much as a lack.",
            )}
          </p>
          {prose?.lacks.map((entry) => (
            <MoreProse key={entry.title} entry={entry} />
          ))}
        </li>

        <li>
          <p className={styles.patternHead}>
            <strong>{t("Dispositors")}</strong>
            {" — "}
            {dispositors.finalDispositor ? (
              <>
                {t("final dispositor")}{" "}
                <Glyph planet={dispositors.finalDispositor} />
                {t(PLANET_NAMES[dispositors.finalDispositor])}
              </>
            ) : dispositors.inDomicile.length > 1 ? (
              <>
                {t("no single final dispositor —")}{" "}
                {dispositors.inDomicile.map((p, i) => (
                  <span key={p}>
                    {i > 0 && ", "}
                    <Glyph planet={p} />
                    {t(PLANET_NAMES[p])}
                  </span>
                ))}{" "}
                {t("each dispose their own chains")}
              </>
            ) : (
              t("no final dispositor — the chains close in a loop")
            )}
            {dispositors.mutualReceptions.length > 0 && (
              <>
                {" · "}
                {t("mutual reception:")}{" "}
                {dispositors.mutualReceptions.map(([a, b], i) => (
                  <span key={`${a}-${b}`}>
                    {i > 0 && ", "}
                    {t(PLANET_NAMES[a])} ⇄ {t(PLANET_NAMES[b])}
                  </span>
                ))}
              </>
            )}
          </p>
          <p className={styles.patternCopy}>
            {t(
              "Each planet is disposed by the traditional ruler of its sign; a chart that funnels to one planet in its own sign puts that planet in charge of the whole story.",
            )}
          </p>
        </li>

        {houseRulers && (
          <li>
            <p className={styles.patternHead}>
              <strong>{t("House rulers")}</strong>
            </p>
            <div className="tableWrap">
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">{t("House")}</th>
                    <th scope="col">{t("Cusp")}</th>
                    <th scope="col">{t("Ruler")}</th>
                    <th scope="col">{t("Placed in")}</th>
                  </tr>
                </thead>
                <tbody>
                  {houseRulers.map((r) => (
                    <tr key={r.house}>
                      <td>{ordinalHouse(r.house, t.lang)}</td>
                      <td>{t(SIGN_NAMES[r.cuspSign])}</td>
                      <td>
                        <Glyph planet={r.ruler} />
                        {t(PLANET_NAMES[r.ruler])}
                        {r.modernRuler && (
                          <span className={styles.orb}>
                            {" "}
                            {t("(modern {planet})", {
                              planet: t(PLANET_NAMES[r.modernRuler]),
                            })}
                          </span>
                        )}
                      </td>
                      <td>
                        {t("{house} house, {sign}", {
                          house: ordinalHouse(r.rulerHouse, t.lang),
                          sign: t(SIGN_NAMES[r.rulerSign]),
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className={styles.patternCopy}>
              {t(
                "Where a house’s ruler sits tells where that house’s affairs get worked out — the 7th ruler in the 10th brings partnership into career, and so on.",
              )}
            </p>
          </li>
        )}
      </ul>
      <p className={styles.patternNote}>
        {t(
          "Shape by Jones’s conventional rules (60° group gaps, 120°/180°/240° thresholds); rulerships traditional, modern co-rulers noted.",
        )}
      </p>
    </section>
  );
}
