"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type {
  AngleAspect,
  AntisciaContact,
  Aspect,
  DeclinationAspect,
  NodeVariant,
  Planet,
  PlanetDeclination,
  PointPlacement,
} from "@astralsync/astro-core";
import type { AspectMotion } from "@/lib/aspectMotion";
import { chartDegreeLore } from "@/lib/degreeLore";
import { chartDignities, hasAnyDignity } from "@/lib/dignityDisplay";
import type { WheelChart } from "@/lib/view-types";
import {
  loadChartSettings,
  saveChartSettings,
  type ChartView,
} from "@/lib/chartSettings";
import { useTabList } from "@/components/useTabList";
import { useT } from "@/components/i18n/useT";
import type { TFunction } from "@/lib/i18n/translate";
import {
  ASPECT_NAMES,
  PLANET_NAMES,
  POINT_NAMES,
  SIGN_NAMES,
  formatDegreeInSign,
} from "@/components/format";
import {
  layoutWheel,
  longitudeToScreenAngle,
  polarToXY,
  wheelRotation,
} from "./geometry";
import {
  ASPECT_COLOR,
  Glyph,
  PLANET_GLYPH_CHARS,
  POINT_GLYPH_CHARS,
  SIGN_GLYPH_CHARS,
} from "./glyphs";
import { AspectTable, PlacementsTable } from "./ChartTables";
import DownloadChartButton from "./DownloadChartButton";
import PlacementDetail, { type Selection } from "./PlacementDetail";
import { DignityTable } from "./DegreeLore";
import SolarChartNotice from "./SolarChartNotice";
import PinchZoom from "./PinchZoom";
import styles from "./chart.module.css";

/** Points available per node variant, computed server-side from the stored
 *  UTC instant. Both variants ship so the toggle is instant and offline. */
export interface ChartPoints {
  mean: PointPlacement[];
  true: PointPlacement[];
}


function pointAriaLabel(p: PointPlacement, t: TFunction): string {
  const parts = [
    t(POINT_NAMES[p.point]),
    `${formatDegreeInSign(p.degreeInSign)} ${t(SIGN_NAMES[p.sign])}`,
  ];
  if (p.house !== null) parts.push(t("house {n}", { n: p.house }));
  if (p.retrograde) parts.push(t("retrograde"));
  return parts.join(", ");
}

function planetAriaLabel(
  chart: WheelChart,
  planet: Planet,
  t: TFunction,
): string {
  const p = chart.placements.find((pl) => pl.planet === planet)!;
  const parts = [
    t(PLANET_NAMES[p.planet]),
    `${formatDegreeInSign(p.degreeInSign)} ${t(SIGN_NAMES[p.sign])}`,
  ];
  if (p.house !== null) parts.push(t("house {n}", { n: p.house }));
  if (p.retrograde) parts.push(t("retrograde"));
  if (
    p.planet === "moon" &&
    chart.uncertainties.some((u) => u.field === "moon_sign")
  ) {
    parts.push(t("sign uncertain"));
  }
  return parts.join(", ");
}

/**
 * The SVG natal wheel, rendered purely from stored snapshot JSON. Hover
 * previews a placement or aspect; click/tap/Enter pins it into the detail
 * card. Glyph positions are collision-adjusted; ticks and aspect chords stay
 * at the true longitudes.
 */
export default function ChartWheel({
  chart,
  points = null,
  minorAspects = null,
  angleAspects = null,
  declinations = null,
  antisciaContacts = null,
  aspectMotion,
  downloadName = "chart",
  viewOverride,
}: {
  chart: WheelChart;
  points?: ChartPoints | null;
  /** Read-time minor-aspect overlay (never stored); computed server-side
   *  with fixed tight orbs. Null hides the toggle entirely. */
  minorAspects?: Aspect[] | null;
  /** Read-time aspects to the ASC/MC (never stored) — table view only; the
   *  wheel's chord layout stays planet-to-planet. */
  angleAspects?: AngleAspect[] | null;
  /** Read-time declinations + parallels (never stored) — table view and
   *  detail card; the wheel itself stays a longitude instrument. */
  declinations?: {
    rows: PlanetDeclination[];
    aspects: DeclinationAspect[];
  } | null;
  /** Read-time antiscia contacts (never stored) — table view only. */
  antisciaContacts?: AntisciaContact[] | null;
  /** Applying/separating verdicts for the table view (birth-instant speeds,
   *  computed server-side). */
  aspectMotion?: AspectMotion;
  downloadName?: string;
  /** Pin the view and hide the switch — the print report forces "wheel"
   *  because it renders its own tables. */
  viewOverride?: "wheel";
}) {
  const t = useT();
  // Preferences load after mount (localStorage is unavailable during SSR);
  // the pre-hydration frame renders the defaults.
  const [showPoints, setShowPoints] = useState(true);
  const [nodeVariant, setNodeVariant] = useState<NodeVariant>("true");
  const [showMinors, setShowMinors] = useState(false);
  const [chartView, setChartView] = useState<ChartView>("wheel");
  useEffect(() => {
    const s = loadChartSettings();
    setShowPoints(s.showPoints);
    setNodeVariant(s.nodeVariant);
    setShowMinors(s.showMinorAspects);
    setChartView(s.chartView);
  }, []);
  const view: ChartView = viewOverride ?? chartView;
  // Several wheels can share a page (CyclesPanel renders up to four), so the
  // tablist ids must be per-instance.
  const viewIdBase = useId();
  const viewTabs = useTabList({
    count: 2,
    selected: view === "wheel" ? 0 : 1,
    onSelect: (i) => {
      const next: ChartView = i === 1 ? "table" : "wheel";
      setChartView(next);
      saveChartSettings({
        showPoints,
        nodeVariant,
        showMinorAspects: showMinors,
        chartView: next,
      });
    },
    idBase: viewIdBase,
  });
  const activePoints = useMemo(
    () => (points && showPoints ? points[nodeVariant] : []),
    [points, showPoints, nodeVariant],
  );
  // Read-time classical decoration, pure math over the stored longitudes.
  // Undefined (column and detail rows absent) when the whole chart is neutral.
  const dignities = useMemo(() => {
    const d = chartDignities(chart.placements);
    return hasAnyDignity(d) ? d : undefined;
  }, [chart.placements]);

  // What each degree says for itself: its lords, the minor dignities, and
  // the fixed stars on it — read-time like the dignities above.
  const lore = useMemo(() => chartDegreeLore(chart, activePoints), [chart, activePoints]);

  const layout = useMemo(
    () => layoutWheel(chart, undefined, activePoints),
    [chart, activePoints],
  );
  // Minor chords are decorative (non-interactive, outside the selection
  // model) — endpoints computed with the same rotation as the major chords.
  const minorChords = useMemo(() => {
    if (!minorAspects || !showMinors) return [];
    const rotation = wheelRotation(chart);
    const lonByPlanet = new Map(
      chart.placements.map((p) => [p.planet, p.longitude]),
    );
    const chordEnd = (planet: Planet) =>
      polarToXY(
        layout.center,
        layout.radii.hub,
        longitudeToScreenAngle(lonByPlanet.get(planet) ?? 0, rotation),
      );
    return minorAspects.map((a) => ({
      ...a,
      from: chordEnd(a.a),
      to: chordEnd(a.b),
    }));
  }, [minorAspects, showMinors, chart, layout]);
  // Table view: majors by orb, minors appended (also by orb) when toggled.
  const tableAspects = useMemo(() => {
    const majors = [...chart.aspects].sort((a, b) => a.orb - b.orb);
    if (!showMinors || !minorAspects) return majors;
    return [...majors, ...[...minorAspects].sort((a, b) => a.orb - b.orb)];
  }, [chart.aspects, showMinors, minorAspects]);
  const svgRef = useRef<SVGSVGElement>(null);
  const [pinned, setPinned] = useState<Selection>(null);
  const [hovered, setHovered] = useState<Selection>(null);
  const selection = hovered ?? pinned;

  const housesUncertain = chart.uncertainties.some(
    (u) => u.field === "houses" && !chart.houses?.fallbackApplied,
  );
  const moonUncertain = chart.uncertainties.some(
    (u) => u.field === "moon_sign",
  );
  const ascUncertain = chart.uncertainties.some(
    (u) => u.field === "ascendant",
  );

  function isPlanetActive(planet: Planet): boolean {
    if (!selection) return true;
    if (selection.kind === "planet") return selection.planet === planet;
    if (selection.kind === "point") return false;
    const a = chart.aspects[selection.index];
    return a ? a.a === planet || a.b === planet : true;
  }

  function isAspectActive(index: number): boolean {
    if (!selection) return true;
    if (selection.kind === "aspect") return selection.index === index;
    const a = chart.aspects[index];
    return (
      selection.kind === "planet" &&
      (a.a === selection.planet || a.b === selection.planet)
    );
  }

  function togglePin(next: Exclude<Selection, null>) {
    setPinned((cur) =>
      cur &&
      ((cur.kind === "planet" &&
        next.kind === "planet" &&
        cur.planet === next.planet) ||
        (cur.kind === "point" &&
          next.kind === "point" &&
          cur.point === next.point) ||
        (cur.kind === "aspect" &&
          next.kind === "aspect" &&
          cur.index === next.index))
        ? null
        : next,
    );
  }

  // The svg keeps its descriptive aria-label, so the tabpanel's labelledby
  // (which would just say "Wheel") is dropped; role="group" — not "img" —
  // because the subtree holds focusable planet/aspect buttons.
  const wheelPanel = viewTabs.getPanelProps(0);
  const svgA11y = viewOverride
    ? { role: "group" as const }
    : { role: wheelPanel.role, id: wheelPanel.id, tabIndex: wheelPanel.tabIndex };

  return (
    <div className={styles.wheelWrap}>
      <div className={styles.wheelColumn}>
        {!viewOverride && (
          <div
            className={styles.viewSwitch}
            role="tablist"
            aria-label={t("Chart display")}
          >
            <button {...viewTabs.getTabProps(0)}>{t("Wheel")}</button>
            <button {...viewTabs.getTabProps(1)}>{t("Table")}</button>
          </div>
        )}
        {view === "table" ? (
          <div {...viewTabs.getPanelProps(1)}>
            <PlacementsTable
              placements={chart.placements}
              points={activePoints}
              showHouses={chart.houses !== null}
              moonUncertain={moonUncertain}
              moonReason={
                chart.uncertainties.find((u) => u.field === "moon_sign")
                  ?.reason
              }
              dignities={dignities}
              declinations={declinations?.rows}
            />
            <AspectTable
              aspects={tableAspects}
              angleAspects={angleAspects ?? []}
              declinationAspects={declinations?.aspects ?? []}
              antisciaContacts={antisciaContacts ?? []}
              motion={aspectMotion}
            />
            <DignityTable lore={lore} />
          </div>
        ) : (
        <PinchZoom>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${layout.size} ${layout.size}`}
          className={styles.wheel}
          {...svgA11y}
          aria-label={
            chart.isSolarChart
              ? t("Solar chart wheel (no houses — birth time unknown)")
              : t("Natal chart wheel")
          }
        >
          {/* Sign ring */}
          {layout.signs.map((s, i) => (
            <path
              key={s.sign}
              d={s.path}
              className={i % 2 === 0 ? styles.signEven : styles.signOdd}
            />
          ))}
          {layout.signs.map((s) => (
            <g key={`label-${s.sign}`}>
              <title>{t(SIGN_NAMES[s.sign])}</title>
              <Glyph
                char={SIGN_GLYPH_CHARS[s.sign]}
                x={s.labelPoint.x}
                y={s.labelPoint.y}
                size={17}
                fill="var(--accent)"
              />
            </g>
          ))}

          {/* House cusps and numbers */}
          {layout.houses?.map((h) => (
            <g key={h.house}>
              <line
                x1={h.from.x}
                y1={h.from.y}
                x2={h.to.x}
                y2={h.to.y}
                className={styles.cusp}
              />
              <text
                x={h.labelPoint.x}
                y={h.labelPoint.y}
                className={
                  housesUncertain ? styles.houseNumUncertain : styles.houseNum
                }
                textAnchor="middle"
                dominantBaseline="central"
              >
                {h.house}
                {housesUncertain && <title>{t("House placements uncertain")}</title>}
              </text>
            </g>
          ))}

          {/* Hub circle */}
          <circle
            cx={layout.center.x}
            cy={layout.center.y}
            r={layout.radii.hub}
            className={styles.hubRing}
          />

          {/* ASC / MC markers */}
          {layout.angles && (
            <g>
              <line
                x1={layout.angles.ascendantInner.x}
                y1={layout.angles.ascendantInner.y}
                x2={layout.angles.ascendant.x}
                y2={layout.angles.ascendant.y}
                className={styles.angleLine}
              />
              <text
                x={layout.angles.ascendant.x}
                y={layout.angles.ascendant.y}
                className={styles.angleLabel}
                textAnchor="middle"
                dominantBaseline="central"
              >
                ASC
                {ascUncertain && <title>{t("Ascendant uncertain")}</title>}
              </text>
              {ascUncertain && (
                <circle
                  cx={layout.angles.ascendant.x + 14}
                  cy={layout.angles.ascendant.y - 6}
                  r={3}
                  className={styles.uncertainDot}
                />
              )}
              <line
                x1={layout.angles.mcInner.x}
                y1={layout.angles.mcInner.y}
                x2={layout.angles.mc.x}
                y2={layout.angles.mc.y}
                className={styles.angleLine}
              />
              <text
                x={layout.angles.mc.x}
                y={layout.angles.mc.y}
                className={styles.angleLabel}
                textAnchor="middle"
                dominantBaseline="central"
              >
                MC
              </text>
            </g>
          )}

          {/* Minor-aspect overlay: dashed, muted, non-interactive — drawn
              beneath the major chords so it never competes for the eye. */}
          {minorChords.map((a) => (
            <line
              key={`minor-${a.a}-${a.b}-${a.type}`}
              x1={a.from.x}
              y1={a.from.y}
              x2={a.to.x}
              y2={a.to.y}
              stroke={ASPECT_COLOR[a.type]}
              strokeWidth={1}
              strokeDasharray="4 3"
              opacity={selection ? 0.12 : 0.55}
            >
              <title>
                {t("{a} {aspect} {b}, orb {orb}°", {
                  a: t(PLANET_NAMES[a.a]),
                  aspect: t(ASPECT_NAMES[a.type]).toLowerCase(),
                  b: t(PLANET_NAMES[a.b]),
                  orb: a.orb.toFixed(1),
                })}
              </title>
            </line>
          ))}

          {/* Aspect chords (drawn under planet glyphs) */}
          {layout.aspects.map((a, i) => (
            <g key={`${a.a}-${a.b}-${a.type}`}>
              <line
                x1={a.from.x}
                y1={a.from.y}
                x2={a.to.x}
                y2={a.to.y}
                stroke={ASPECT_COLOR[a.type]}
                strokeWidth={isAspectActive(i) ? 1.8 : 1}
                opacity={isAspectActive(i) ? 0.95 : 0.22}
              />
              {/* Wide invisible twin for hover/tap/focus */}
              <line
                x1={a.from.x}
                y1={a.from.y}
                x2={a.to.x}
                y2={a.to.y}
                stroke="transparent"
                strokeWidth={10}
                role="button"
                tabIndex={0}
                aria-label={t("{a} {aspect} {b}, orb {orb} degrees", {
                  a: t(PLANET_NAMES[a.a]),
                  aspect: t(ASPECT_NAMES[a.type]).toLowerCase(),
                  b: t(PLANET_NAMES[a.b]),
                  orb: a.orb.toFixed(1),
                })}
                className={styles.hit}
                onMouseEnter={() => setHovered({ kind: "aspect", index: i })}
                onMouseLeave={() => setHovered(null)}
                onClick={() => togglePin({ kind: "aspect", index: i })}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    togglePin({ kind: "aspect", index: i });
                  }
                }}
              />
            </g>
          ))}

          {/* Point ticks and glyphs (nodes, Lilith) */}
          {layout.points.map((p) => {
            const placement = activePoints.find((ap) => ap.point === p.point)!;
            return (
              <g key={p.point}>
                <line
                  x1={p.tickFrom.x}
                  y1={p.tickFrom.y}
                  x2={p.tickTo.x}
                  y2={p.tickTo.y}
                  className={styles.tick}
                />
                <g
                  role="button"
                  tabIndex={0}
                  aria-label={pointAriaLabel(placement, t)}
                  className={styles.planet}
                  opacity={
                    !selection ||
                    (selection.kind === "point" && selection.point === p.point)
                      ? 0.85
                      : 0.3
                  }
                  onMouseEnter={() =>
                    setHovered({ kind: "point", point: p.point })
                  }
                  onMouseLeave={() => setHovered(null)}
                  onClick={() => togglePin({ kind: "point", point: p.point })}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      togglePin({ kind: "point", point: p.point });
                    }
                  }}
                >
                  <circle
                    cx={p.glyphPoint.x}
                    cy={p.glyphPoint.y}
                    r={13}
                    className={styles.planetHalo}
                  />
                  <Glyph
                    char={POINT_GLYPH_CHARS[p.point]}
                    x={p.glyphPoint.x}
                    y={p.glyphPoint.y}
                    size={15}
                    fill="var(--text-muted)"
                  />
                  {p.retrograde && (
                    <text
                      x={p.glyphPoint.x + 10}
                      y={p.glyphPoint.y + 9}
                      className={styles.retro}
                      aria-hidden="true"
                    >
                      ℞
                    </text>
                  )}
                </g>
              </g>
            );
          })}

          {/* Planet ticks at true longitudes */}
          {layout.planets.map((p) => (
            <line
              key={`tick-${p.planet}`}
              x1={p.tickFrom.x}
              y1={p.tickFrom.y}
              x2={p.tickTo.x}
              y2={p.tickTo.y}
              className={styles.tick}
            />
          ))}

          {/* Planet glyphs (collision-adjusted positions) */}
          {layout.planets.map((p) => (
            <g
              key={p.planet}
              role="button"
              tabIndex={0}
              aria-label={planetAriaLabel(chart, p.planet, t)}
              className={styles.planet}
              opacity={isPlanetActive(p.planet) ? 1 : 0.35}
              onMouseEnter={() =>
                setHovered({ kind: "planet", planet: p.planet })
              }
              onMouseLeave={() => setHovered(null)}
              onClick={() => togglePin({ kind: "planet", planet: p.planet })}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  togglePin({ kind: "planet", planet: p.planet });
                }
              }}
            >
              <circle
                cx={p.glyphPoint.x}
                cy={p.glyphPoint.y}
                r={13}
                className={styles.planetHalo}
              />
              <Glyph
                char={PLANET_GLYPH_CHARS[p.planet]}
                x={p.glyphPoint.x}
                y={p.glyphPoint.y}
                size={17}
              />
              {p.retrograde && (
                <text
                  x={p.glyphPoint.x + 10}
                  y={p.glyphPoint.y + 9}
                  className={styles.retro}
                  aria-hidden="true"
                >
                  ℞
                </text>
              )}
              {p.planet === "moon" && moonUncertain && (
                <circle
                  cx={p.glyphPoint.x + 10}
                  cy={p.glyphPoint.y - 9}
                  r={3}
                  className={styles.uncertainDot}
                />
              )}
            </g>
          ))}
        </svg>
        </PinchZoom>
        )}

        {(points || (minorAspects && minorAspects.length > 0)) && (
          <div className={styles.pointControls}>
            {points && (
            <label>
              <input
                type="checkbox"
                checked={showPoints}
                onChange={(e) => {
                  setShowPoints(e.target.checked);
                  saveChartSettings({
                    showPoints: e.target.checked,
                    nodeVariant,
                    showMinorAspects: showMinors,
                    chartView,
                  });
                  if (!e.target.checked) {
                    setPinned((cur) => (cur?.kind === "point" ? null : cur));
                    setHovered((cur) => (cur?.kind === "point" ? null : cur));
                  }
                }}
              />{" "}
              {t("Points (nodes, Lilith, the lots)")}
            </label>
            )}
            {points && showPoints && (
              <label>
                {t("Node:")}{" "}
                <select
                  value={nodeVariant}
                  onChange={(e) => {
                    const v = e.target.value as NodeVariant;
                    setNodeVariant(v);
                    saveChartSettings({
                      showPoints,
                      nodeVariant: v,
                      showMinorAspects: showMinors,
                      chartView,
                    });
                  }}
                >
                  <option value="true">{t("True")}</option>
                  <option value="mean">{t("Mean")}</option>
                </select>
              </label>
            )}
            {minorAspects && minorAspects.length > 0 && (
              <label>
                <input
                  type="checkbox"
                  checked={showMinors}
                  onChange={(e) => {
                    setShowMinors(e.target.checked);
                    saveChartSettings({
                      showPoints,
                      nodeVariant,
                      showMinorAspects: e.target.checked,
                      chartView,
                    });
                  }}
                />{" "}
                {t("Minor aspects ({count})", { count: minorAspects.length })}
              </label>
            )}
          </div>
        )}

        {view === "wheel" && (
          <DownloadChartButton svgRef={svgRef} baseName={downloadName} />
        )}

        {chart.houses?.fallbackApplied && (
          <p className={styles.fallbackChip}>
            {t(
              "Whole Sign houses shown — Placidus is undefined at this latitude.",
            )}
          </p>
        )}
        {chart.isSolarChart && <SolarChartNotice chart={chart} />}
      </div>

      {view === "wheel" && (
        <PlacementDetail
          chart={chart}
          points={activePoints}
          selection={selection}
          pinned={pinned}
          dignities={dignities}
          declinations={declinations?.rows}
          lore={lore}
        />
      )}
    </div>
  );
}
