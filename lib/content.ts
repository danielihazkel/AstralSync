import fs from "node:fs";
import path from "node:path";
import {
  DEFAULT_ORBS,
  PLANETS,
  declinationsAt,
  degreeLords,
  detectAngleAspects,
  detectPatterns,
  essentialDignity,
  partOfFortunePlacement,
  partOfSpiritPlacement,
  pointsAt,
  signOf,
  type AngleBody,
  type DegreeLords,
  type NodeVariant,
  type Planet,
  type PointName,
  type PointPlacement,
  type SolarCondition,
} from "@astralsync/astro-core";
import {
  MOON_PHASE_SEGMENTS,
  natalAngleAspectKey,
  natalAspectKey,
  transitAspectKey,
} from "./contentKeys";
import type { ChartStats } from "./chartStats";
import { chartDegreeLore, minorDignities, type MinorDignity } from "./degreeLore";
import { chartDignities } from "./dignityDisplay";
import type { WheelChart } from "./view-types";
import { CONTENT_VERSION } from "./versions";
import { chartNakshatras, pointsForDisplay } from "./zodiac";
import {
  elementDominance,
  modalityDominance,
  type ElementDominance,
  type ModalityDominance,
} from "./dominance";
import { makeT, type TFunction } from "./i18n/translate";
import { synthesizeReading } from "./synthesis";

/**
 * Loader for the interpretation content library (PRD §5, ARCHITECTURE §7).
 * Server-only (reads `content/` from disk); the UI receives plain
 * `ResolvedReading` objects. Entries are Markdown files with a minimal flat
 * frontmatter — see content/README.md for the authoring guide.
 *
 * Note for a future standalone build (`output: "standalone"`, Phase 1g+):
 * `content/` is read at runtime from the project root and would need to be
 * added to `outputFileTracingIncludes` in next.config.ts.
 */

export const CONTENT_CATEGORIES = [
  "planet_in_sign",
  "planet_in_house",
  "aspect",
  // Natal planet-to-angle aspects (ASC/MC, majors only). These archetypes
  // also serve as the fallback prose for the transit and synastry angle
  // surfaces, mirroring the transit_aspect → aspect chain.
  "angle_aspect",
  "ascendant_sign",
  // The other angle: the MC's sign, resolved from houses (absent on solar
  // charts, exactly like the Ascendant).
  "mc_sign",
  // Whole-chart patterns (stellium, grand trine, …). Prose is per-type; the
  // specific planets ride in the section's source line.
  "chart_pattern",
  // Natal retrograde planets, Mercury–Pluto (luminaries never retrograde).
  "natal_retrograde",
  // Essential dignity states for the classical seven (dignity/<planet>/<state>):
  // the sign-level states domicile/exaltation/detriment/fall, and the
  // degree-level ones triplicity/term/face/peregrine — emitted per planet
  // that holds them.
  "dignity",
  // The 36 decans (decan/<sign>/<1|2|3>), read for the Sun, the Moon and the
  // Ascendant; and the fixed stars of the catalogue in astro-core
  // (fixed_star/<id>), read when one stands on a planet or an angle.
  "decan",
  "fixed_star",
  // The 27 lunar mansions of the sidereal zodiac (nakshatra/<id>, ids from
  // astro-core/nakshatra.ts) — read for the Moon and the Ascendant, and only
  // on a chart shown sidereally (lib/zodiac.ts).
  "nakshatra",
  // Relationship-chart sign placements (composite AND Davison — both are the
  // bond's own chart), authored for Sun/Moon/Mercury/Venus/Mars/Jupiter.
  "composite_in_sign",
  // Calculated points in sign: nodes, Lilith, Part of Fortune. Point-keyed
  // (not planet-keyed) on purpose — see astro-core/points.ts.
  "point_in_sign",
  // Synastry pair prose, Phase 3c — authoring is the optional 3d Tier 6;
  // the aspect list degrades to prose-less rows until entries land.
  "synastry_aspect",
  // One chart's planet on the other's ASC/MC; unauthored keys fall back
  // to the natal `angle_aspect` archetypes on the synastry page.
  "synastry_angle_aspect",
  // Transit prose: transiting outer planets over natal points. Directional
  // keys (transiter first); unauthored pairs fall back to natal `aspect`
  // archetypes in the forecast prompt and transit list.
  "transit_aspect",
  // Transiting outer planets over the natal ASC/MC; unauthored keys fall
  // back to the natal `angle_aspect` archetypes in the transit list.
  "transit_angle_aspect",
  // Cycles-tab prose, resolved by the cycles route into fixed section
  // slots: the profected house's year theme, the progressed Sun/ASC sign
  // chapters, and one overview per return type.
  "profection_year",
  "progressed_sun_sign",
  "progressed_asc_sign",
  // The progressed Moon's ~2½-year sign chapters, and the sign of a
  // zodiacal-releasing general period (one entry serves both lots; the
  // section says which lot it is released from).
  "progressed_moon_sign",
  "zodiacal_releasing",
  "return_overview",
  // Single overview for the solar-arc directions section (contacts reuse
  // the natal `aspect` archetypes' doctrine; no per-pair matrix).
  "solar_arc",
  // The firdaria period's lord (seven planets and the two nodes), resolved
  // by the cycles route into the Firdaria section.
  "firdaria_lord",
  // Planetary condition in the natal reading: closeness to the Sun
  // (cazimi / combust / under the beams) and declination beyond the
  // Sun's reach (one overview; the planet rides in the source line).
  "solar_condition",
  "out_of_bounds",
  // The Moon's phase on the Today strip and the almanac — the current
  // sky's quality, not a natal reading.
  "moon_phase",
  // Chart → Shape & balance: the Jones shape, a hemisphere emphasis, and
  // an element or mode with no planet at all.
  "chart_shape",
  "hemisphere",
  "element_lack",
  "modality_lack",
  "element_dominance",
  "modality_dominance",
  "life_path",
  "destiny",
  "soul_urge",
  // Numerology's time cycles (numero-core cycles.ts): the personal year
  // (1–9 and the masters), the four pinnacles (same values) and their
  // challenges (0–8 — differences of single digits, never masters).
  "personal_year",
  "pinnacle",
  "challenge",
  // Hebrew (Mazal) categories, Phase 2c — authored under content/he.
  "mazal_month",
  "day_planet",
  "hour_planet",
  "sefer_yetzirah",
  "hebrew_date_gematria",
  "name_gematria",
] as const;

export type ContentCategory = (typeof CONTENT_CATEGORIES)[number];

export interface ContentEntry {
  /** Canonical id, e.g. "planet_in_sign/sun/aries" — always matches the path. */
  key: string;
  category: ContentCategory;
  title: string;
  /** Short clause consumed by template synthesis; required for
   *  element_dominance and life_path entries, optional elsewhere. */
  essence: string | null;
  bodyMd: string;
  /** The tree the text was read from (absent on hand-built entries: "en").
   *  In a localized index entries of both languages sit side by side. */
  locale?: ContentLocale;
}

export interface ContentIndex {
  /** CONTENT_VERSION at load time. */
  version: string;
  entries: Map<string, ContentEntry>;
  /** Set on a localized index (`loadLocalizedIndex`): the language it was
   *  assembled for. The resolvers word their own text — section titles,
   *  provenance lines, the synthesis — in it. Absent ⇒ English. */
  lang?: ContentLocale;
}

/**
 * Derive the canonical key from a root-relative file path: directories map
 * verbatim, and hyphens in the filename become key segments —
 * "planet_in_sign/sun-aries.md" → "planet_in_sign/sun/aries".
 */
export function keyFromPath(relPath: string): string {
  const normalized = relPath.replace(/\\/g, "/").replace(/\.md$/, "");
  const slash = normalized.lastIndexOf("/");
  const dir = normalized.slice(0, slash + 1);
  const file = normalized.slice(slash + 1);
  return dir + file.replace(/-/g, "/");
}

/**
 * Parse an entry file: "---\nname: value\n…\n---\nbody". Flat string values
 * only — no nesting, quoting, or arrays. Throws (with the file path) on any
 * malformed input; the content lint test keeps the shipped tree parseable.
 */
export function parseEntryFile(raw: string, relPath: string): ContentEntry {
  const fail = (why: string): never => {
    throw new Error(`Malformed content entry ${relPath}: ${why}`);
  };

  const lines = raw.split(/\r?\n/);
  if (lines[0] !== "---") fail("must start with a --- frontmatter fence");
  const end = lines.indexOf("---", 1);
  if (end === -1) fail("unterminated frontmatter");

  const fields = new Map<string, string>();
  for (const line of lines.slice(1, end)) {
    if (line.trim() === "") continue;
    const colon = line.indexOf(":");
    if (colon === -1) fail(`frontmatter line without a colon: "${line}"`);
    fields.set(line.slice(0, colon).trim(), line.slice(colon + 1).trim());
  }

  const key = fields.get("key") ?? fail("missing key");
  const title = fields.get("title") ?? fail("missing title");
  const category = key.split("/")[0] as ContentCategory;
  if (!CONTENT_CATEGORIES.includes(category)) {
    fail(`unknown category "${category}"`);
  }
  const bodyMd = lines
    .slice(end + 1)
    .join("\n")
    .trim();
  if (bodyMd === "") fail("empty body");

  return { key, category, title, essence: fields.get("essence") ?? null, bodyMd };
}

export type ContentLocale = "en" | "he";

/** Text direction per locale — the UI sets `dir` from this, never guesses. */
export const LOCALE_DIRECTION: Record<ContentLocale, "ltr" | "rtl"> = {
  en: "ltr",
  he: "rtl",
};

/** Root of a locale's content tree. Keys are locale-free (content/README.md),
 *  so localization is a sibling tree with the same key taxonomy. */
export function contentRoot(locale: ContentLocale): string {
  return path.join(process.cwd(), "content", locale);
}

const DEFAULT_ROOT = contentRoot("en");

/** Process-lifetime cache per root — content is in-repo and immutable at
 *  runtime (restart the server to pick up edits). */
const indexCache = new Map<string, ContentIndex>();

function walkMarkdownFiles(root: string, dir = ""): string[] {
  const out: string[] = [];
  const abs = path.join(root, dir);
  for (const d of fs.readdirSync(abs, { withFileTypes: true })) {
    const rel = dir === "" ? d.name : `${dir}/${d.name}`;
    if (d.isDirectory()) out.push(...walkMarkdownFiles(root, rel));
    else if (d.name.endsWith(".md")) out.push(rel);
  }
  return out;
}

export function loadContentIndex(root: string = DEFAULT_ROOT): ContentIndex {
  const cached = indexCache.get(root);
  if (cached) return cached;

  const locale: ContentLocale = root === contentRoot("he") ? "he" : "en";
  const entries = new Map<string, ContentEntry>();
  for (const rel of walkMarkdownFiles(root)) {
    const entry = parseEntryFile(fs.readFileSync(path.join(root, rel), "utf8"), rel);
    entry.locale = locale;
    const expected = keyFromPath(rel);
    if (entry.key !== expected) {
      throw new Error(
        `Content entry ${rel} declares key "${entry.key}" but its path implies "${expected}"`,
      );
    }
    entries.set(entry.key, entry);
  }

  const index: ContentIndex = { version: CONTENT_VERSION, entries };
  indexCache.set(root, index);
  return index;
}

const localizedCache = new Map<ContentLocale, ContentIndex>();

/**
 * The library as a reader of `lang` should see it: every key, with the
 * `lang` text where it has been written and the other language's where it
 * has not. Translation lands entry by entry (content/he mirrors content/en
 * key for key), so a Hebrew reader gets Hebrew for everything translated so
 * far and English for the rest — never a hole. It works the other way too:
 * the Mazal entries exist only in Hebrew, and an English reader still gets
 * them. Each entry keeps its own `locale`; the index carries `lang`.
 */
export function loadLocalizedIndex(lang: ContentLocale): ContentIndex {
  const cached = localizedCache.get(lang);
  if (cached) return cached;
  const primary = loadContentIndex(contentRoot(lang));
  const other = loadContentIndex(contentRoot(lang === "he" ? "en" : "he"));
  const entries = new Map(other.entries);
  for (const [key, entry] of primary.entries) entries.set(key, entry);
  const index: ContentIndex = { version: CONTENT_VERSION, entries, lang };
  localizedCache.set(lang, index);
  return index;
}

export function getEntry(index: ContentIndex, key: string): ContentEntry | null {
  return index.entries.get(key) ?? null;
}

// Key builders live in lib/contentKeys.ts (client-safe — no fs); re-exported
// here so server-side callers keep a single import.
export { natalAngleAspectKey, natalAspectKey, transitAspectKey };

export type ReadingSlot =
  | "sun"
  | "moon"
  | "ascendant"
  | "mc"
  | "mercury"
  | "venus"
  | "mars"
  | "jupiter"
  | "saturn"
  | "uranus"
  | "neptune"
  | "pluto"
  | "element"
  | "modality"
  | "chart_pattern"
  | "aspect"
  | "angle"
  | "retrograde"
  | "dignity"
  | "condition"
  | "decan"
  | "star"
  | "nakshatra"
  | "house"
  | "point"
  | "life_path"
  | "destiny"
  | "soul_urge"
  | "synthesis";

export interface ReadingSection {
  slot: ReadingSlot;
  /** Canonical entry key, or null for the composed synthesis section. */
  key: string | null;
  title: string;
  bodyMd: string;
  /** Human-readable provenance, e.g. "Sun in Leo — 17°04′". */
  source: string;
  /** Set only on node sections when the mean and true nodes land in
   *  different signs: both variants are emitted, tagged, and the Reading
   *  panel shows the one matching the per-browser wheel pref. Untagged
   *  sections apply to every variant. */
  nodeVariant?: NodeVariant;
}

export interface NumeroReadingInput {
  lifePath: number;
  isMaster: boolean;
  /** Null when the profile has no birth name (or no vowels-only number). */
  destiny: { value: number; isMaster: boolean } | null;
  soulUrge: { value: number; isMaster: boolean } | null;
}

export interface ResolvedReading {
  /** Library version this reading was rendered with. */
  contentVersion: string;
  /** Library version the snapshot was computed under. */
  snapshotContentVersion: string;
  /** True when the two differ — the UI shows a provenance note. */
  stale: boolean;
  dominance: ElementDominance;
  modality: ModalityDominance;
  sections: ReadingSection[];
  /** Keys referenced but not authored — sections silently omitted. */
  missingKeys: string[];
}

/** A chart rarely has more than two or three stars on it; a cap keeps a
 *  crowded degree from turning the reading into a star atlas. */
const MAX_STAR_SECTIONS = 6;

const SOLAR_CONDITION_LABELS: Record<SolarCondition, string> = {
  cazimi: "cazimi",
  combust: "combust",
  under_beams: "under the beams",
};

/** The capitalized label keys the interface already translates
 *  (components/format.ts SOLAR_CONDITION_NAMES). */
const SOLAR_CONDITION_KEYS: Record<SolarCondition, string> = {
  cazimi: "Cazimi",
  combust: "Combust",
  under_beams: "Under beams",
};

/**
 * Wording for the reading's own text — the provenance line under each
 * section ("Sun in Leo — 17°04′") — in the reader's language. English keeps
 * its long-standing lowercase forms ("Sun square Moon", "— domicile");
 * other languages reuse the capitalized label keys the interface already
 * translates (lib/i18n/he/common.ts), so a term reads the same in the
 * reading as on the chart.
 */
function readingWords(t: TFunction) {
  const en = t.lang === "en";
  /** A planet or sign name: "sun" → "Sun" → its translation. */
  const name = (s: string) => t(cap(s));
  return {
    name,
    planetIn: (planet: string, sign: string) =>
      t("{planet} in {sign}", { planet, sign: name(sign) }),
    aspect: (a: string, type: string, b: string) =>
      en ? `${a} ${type} ${b}` : t("{a} {aspect} {b}", { a, aspect: t(cap(type)), b }),
    orb: (text: string, orb: number) => `${text} — ${t("orb {orb}", { orb: degreeLabel(orb) })}`,
    dignityState: (state: string) => (en ? state : t(cap(state))),
    minorDignity: (m: MinorDignity) => {
      switch (m) {
        case "triplicity":
          return en ? "triplicity" : t("Triplicity");
        case "term":
          return en ? "own term" : t("Own term");
        case "face":
          return en ? "own face" : t("Own face");
        default:
          return en ? "peregrine" : t("Peregrine");
      }
    },
    solarCondition: (c: SolarCondition) =>
      en ? SOLAR_CONDITION_LABELS[c] : t(SOLAR_CONDITION_KEYS[c]),
    houseOrdinal: (n: number) => (en ? ordinal(n) : String(n)),
    master: (text: string, isMaster: boolean) =>
      isMaster ? `${text} — ${t("master number")}` : text,
  };
}

function cap(s: string): string {
  return s[0].toUpperCase() + s.slice(1);
}

function ordinal(n: number): string {
  const suffix =
    n % 100 >= 11 && n % 100 <= 13
      ? "th"
      : n % 10 === 1
        ? "st"
        : n % 10 === 2
          ? "nd"
          : n % 10 === 3
            ? "rd"
            : "th";
  return `${n}${suffix}`;
}

type CountVars = { count: number; total: number };

/** "6 of 10 planets in fire signs" — one literal per element, so each
 *  language can inflect the phrase as it needs. */
function elementCountLine(t: TFunction, element: string, vars: CountVars): string {
  switch (element) {
    case "fire":
      return t("{count} of {total} planets in fire signs", vars);
    case "earth":
      return t("{count} of {total} planets in earth signs", vars);
    case "air":
      return t("{count} of {total} planets in air signs", vars);
    default:
      return t("{count} of {total} planets in water signs", vars);
  }
}

function modalityCountLine(t: TFunction, modality: string, vars: CountVars): string {
  switch (modality) {
    case "cardinal":
      return t("{count} of {total} planets in cardinal signs", vars);
    case "fixed":
      return t("{count} of {total} planets in fixed signs", vars);
    default:
      return t("{count} of {total} planets in mutable signs", vars);
  }
}

/** Mirrors components/format.ts formatDegreeInSign (lib stays UI-free). */
function degreeLabel(deg: number): string {
  let d = Math.floor(deg);
  let m = Math.round((deg - d) * 60);
  if (m === 60) {
    d += 1;
    m = 0;
  }
  return `${d}°${String(m).padStart(2, "0")}′`;
}

/**
 * Resolve a snapshot pair to its reading: Big Three entries, the Midheaven,
 * element and modality dominance, chart patterns, the tightest natal
 * aspects, natal retrogrades, houses, calculated points, Life Path, and the
 * template synthesis. Missing entries are
 * collected in `missingKeys`, never thrown — the taxonomy is larger than
 * the authored library and degrades gracefully.
 */
export function resolveReading(
  chart: WheelChart,
  numero: NumeroReadingInput | null,
  snapshotContentVersion: string,
  index: ContentIndex = loadContentIndex(),
): ResolvedReading {
  const dominance = elementDominance(chart.placements);
  const modality = modalityDominance(chart.placements);
  const sections: ReadingSection[] = [];
  const missingKeys: string[] = [];
  const t = makeT(index.lang ?? "en");
  const w = readingWords(t);

  const take = (
    key: string,
    slot: ReadingSlot,
    source: string,
    nodeVariant?: NodeVariant,
  ): ContentEntry | null => {
    const entry = getEntry(index, key);
    if (!entry) {
      missingKeys.push(key);
      return null;
    }
    sections.push({
      slot,
      key,
      title: entry.title,
      bodyMd: entry.bodyMd,
      source,
      ...(nodeVariant ? { nodeVariant } : {}),
    });
    return entry;
  };

  const planetSource = (planet: Planet): string => {
    const p = chart.placements.find((pl) => pl.planet === planet);
    const base = p ? w.planetIn(w.name(planet), p.sign) : w.name(planet);
    // Solar charts suppress degree precision (positions are noon estimates).
    return p && !chart.isSolarChart
      ? `${base} — ${degreeLabel(p.degreeInSign)}`
      : base;
  };

  take(`planet_in_sign/sun/${chart.bigThree.sun}`, "sun", planetSource("sun"));
  take(`planet_in_sign/moon/${chart.bigThree.moon}`, "moon", planetSource("moon"));

  if (chart.bigThree.ascendant !== null) {
    take(
      `ascendant_sign/${chart.bigThree.ascendant}`,
      "ascendant",
      t("Rising in {sign}", { sign: w.name(chart.bigThree.ascendant) }),
    );
  }

  // The other angle. Houses are null on a solar chart, so the key is never
  // attempted there — same silent skip as the Ascendant and house sections.
  if (chart.houses !== null) {
    const mcSign = signOf(chart.houses.mc);
    take(
      `mc_sign/${mcSign}`,
      "mc",
      `${t("Midheaven in {sign}", { sign: w.name(mcSign) })} — ${degreeLabel(chart.houses.mc % 30)}`,
    );
  }

  // Personal and social planets get their own sign sections; Jupiter and
  // Saturn move fast enough (1–2.5 years per sign) to stay individually
  // meaningful, so they sit with the placements.
  for (const planet of ["mercury", "venus", "mars", "jupiter", "saturn"] as const) {
    const p = chart.placements.find((pl) => pl.planet === planet);
    if (p) take(`planet_in_sign/${planet}/${p.sign}`, planet, planetSource(planet));
  }

  // The outer planets' signs are cohort-level (7–20+ years per sign) — the
  // UI groups these under a "Generational backdrop" heading.
  for (const planet of ["uranus", "neptune", "pluto"] as const) {
    const p = chart.placements.find((pl) => pl.planet === planet);
    if (p) take(`planet_in_sign/${planet}/${p.sign}`, planet, planetSource(planet));
  }

  const elementEntry = take(
    `element_dominance/${dominance.dominant}`,
    "element",
    elementCountLine(t, dominance.dominant, {
      count: dominance.counts[dominance.dominant],
      total: chart.placements.length,
    }),
  );

  const modalityEntry = take(
    `modality_dominance/${modality.dominant}`,
    "modality",
    modalityCountLine(t, modality.dominant, {
      count: modality.counts[modality.dominant],
      total: chart.placements.length,
    }),
  );

  // Whole-chart patterns, recomputed from the stored placements the same way
  // the Chart tab does. Prose is per-type; the pattern's actual members ride
  // in the source line, so one entry serves every instance.
  for (const pattern of detectPatterns(chart.placements)) {
    const members = pattern.planets.map(w.name).join(", ");
    const source =
      pattern.type === "stellium"
        ? `${t("Stellium in {sign}", { sign: w.name(pattern.signs[0]) })} — ${members}`
        : pattern.apex
          ? `${members} — ${t("apex {planet}", { planet: w.name(pattern.apex) })}`
          : members;
    take(`chart_pattern/${pattern.type}`, "chart_pattern", source);
  }

  // The chart's eight tightest aspects; unauthored pairs (the excluded
  // outer–outer combinations) degrade into missingKeys like everything else.
  const tightest = [...chart.aspects].sort((x, y) => x.orb - y.orb).slice(0, 8);
  for (const asp of tightest) {
    const base = w.aspect(w.name(asp.a), asp.type, w.name(asp.b));
    take(
      natalAspectKey(asp.a, asp.b, asp.type),
      "aspect",
      // Solar-chart positions are noon estimates — suppress orb precision.
      chart.isSolarChart ? base : w.orb(base, asp.orb),
    );
  }

  // Aspects to the chart angles, recomputed at read time exactly like the
  // patterns — angle aspects are never stored on the snapshot. Houses are
  // null on solar charts, so the section silently skips there (an angle
  // built from a noon estimate would mislead). Tightest four by orb.
  if (chart.houses !== null) {
    const angleLabel: Record<AngleBody, string> = {
      ascendant: "Ascendant",
      mc: "Midheaven",
    };
    const angles = detectAngleAspects(chart.placements, chart.houses, DEFAULT_ORBS)
      .sort((x, y) => x.orb - y.orb)
      .slice(0, 4);
    for (const asp of angles) {
      take(
        natalAngleAspectKey(asp.planet, asp.target, asp.type),
        "angle",
        w.orb(w.aspect(w.name(asp.planet), asp.type, t(angleLabel[asp.target])), asp.orb),
      );
    }
  }

  // Natal retrogrades — the luminaries never retrograde, and stations are so
  // slow that solar-chart noon estimates almost never flip the flag.
  for (const p of chart.placements) {
    if (p.retrograde && p.planet !== "sun" && p.planet !== "moon") {
      take(
        `natal_retrograde/${p.planet}`,
        "retrograde",
        t("{planet} retrograde in {sign}", { planet: w.name(p.planet), sign: w.name(p.sign) }),
      );
    }
  }

  // Essential dignities — sign-only doctrine, so solar charts keep these
  // (a noon estimate never moves a planet a whole sign... except the Moon,
  // whose uncertainty is already flagged; its dignity reads from the same
  // stored sign the rest of the reading uses).
  for (const p of chart.placements) {
    const state = essentialDignity(p.planet, p.sign);
    if (state) {
      take(
        `dignity/${p.planet}/${state}`,
        "dignity",
        `${w.planetIn(w.name(p.planet), p.sign)} — ${w.dignityState(state)}`,
      );
    }
  }

  // The degree-level dignities: a triplicity the planet is lord of, its own
  // term, its own face — or none of the five at all (peregrine). They need
  // the degree, so a solar chart's Moon is left out (lib/degreeLore). A
  // planet already read as in detriment or fall is not read again as
  // peregrine: one debility, one section.
  const lore = chartDegreeLore(chart);
  for (const p of chart.placements) {
    const full = lore.dignities[p.planet];
    if (!full) continue;
    for (const minor of minorDignities(full)) {
      if (minor === "peregrine" && full.major !== null) continue;
      // The triplicity texts say which chart the lord belongs to ("in a
      // day chart"); without a birth time only the participating lord,
      // who serves both, can be read.
      if (minor === "triplicity" && lore.isDay === null && full.triplicity !== "participating") {
        continue;
      }
      take(
        `dignity/${p.planet}/${minor}`,
        "dignity",
        `${w.planetIn(w.name(p.planet), p.sign)} — ${w.minorDignity(minor)}`,
      );
    }
  }

  // Planetary condition. Closeness to the Sun for the six classical
  // non-Sun planets (lib/dignityDisplay's doctrine), and declination beyond
  // the Sun's reach. On a solar chart the Moon is left out of both: a noon
  // estimate can be half a day off, and the Moon moves ~13° and several
  // degrees of declination in that time.
  const dignities = chartDignities(chart.placements);
  for (const p of chart.placements) {
    const solar = dignities[p.planet]?.solar;
    if (!solar || (chart.isSolarChart && p.planet === "moon")) continue;
    take(
      `solar_condition/${solar}`,
      "condition",
      `${w.name(p.planet)} — ${w.solarCondition(solar)}`,
    );
  }
  const outOfBounds = declinationsAt(new Date(chart.input.utc)).filter(
    (d) => d.outOfBounds && !(chart.isSolarChart && d.planet === "moon"),
  );
  if (outOfBounds.length > 0) {
    take(
      "out_of_bounds/overview",
      "condition",
      t("{planets} out of bounds", { planets: outOfBounds.map((d) => w.name(d.planet)).join(", ") }),
    );
  }

  // House placements for all ten planets, behind the per-placement
  // house-null guard — solar charts have no houses, so the keys are never
  // attempted (no missingKeys noise). Unlike signs, an outer planet's house
  // is personal (it depends on the birth time and place).
  for (const planet of PLANETS) {
    const p = chart.placements.find((pl) => pl.planet === planet);
    if (p && p.house !== null) {
      take(
        `planet_in_house/${planet}/${p.house}`,
        "house",
        t("{planet} in the {ordinal} house", {
          planet: w.name(planet),
          ordinal: w.houseOrdinal(p.house),
        }),
      );
    }
  }

  // Calculated points, recomputed from the stored instant like the Chart
  // tab's overlay. The wheel's mean/true node toggle is a per-browser pref
  // unavailable server-side, so when the two variants land in different
  // signs (a few weeks around each cusp crossing) the reading carries BOTH
  // node sections, tagged by variant — the panel shows the one matching the
  // browser pref, while server-only surfaces (print, the LLM prompt) keep
  // the true-node section. The Part of Fortune needs an Ascendant, so solar
  // charts list nodes and Lilith only.
  const POINT_LABELS: Record<PointName, string> = {
    north_node: "North Node",
    south_node: "South Node",
    lilith: "Lilith",
    part_of_fortune: "Part of Fortune",
    part_of_spirit: "Part of Spirit",
    // Wheel points only. The Vertex and East Point are angles, not points
    // with sign delineations — they never enter the reading, and no
    // point_in_sign entries are authored for them.
    vertex: "Vertex",
    east_point: "East Point",
  };
  const takePoint = (pt: PointPlacement, variant?: NodeVariant): void => {
    const base = w.planetIn(t(POINT_LABELS[pt.point]), pt.sign);
    // Solar charts suppress degree precision, like the planet sections.
    const source = chart.isSolarChart ? base : `${base} — ${degreeLabel(pt.degreeInSign)}`;
    take(
      `point_in_sign/${pt.point}/${pt.sign}`,
      "point",
      variant ? `${source} ${variant === "true" ? t("(true node)") : t("(mean node)")}` : source,
      variant,
    );
  };
  const instant = new Date(chart.input.utc);
  // The points are computed tropically; a chart shown sidereally moves them
  // with everything else.
  const meanPoints = pointsForDisplay(pointsAt(instant, "mean"), chart.display);
  for (const pt of pointsForDisplay(pointsAt(instant, "true"), chart.display)) {
    const mean =
      pt.point === "north_node" || pt.point === "south_node"
        ? meanPoints.find((m) => m.point === pt.point)
        : undefined;
    if (mean && mean.sign !== pt.sign) {
      takePoint(pt, "true");
      takePoint(mean, "mean");
    } else {
      takePoint(pt);
    }
  }
  if (chart.houses !== null) {
    const sun = chart.placements.find((p) => p.planet === "sun");
    const moon = chart.placements.find((p) => p.planet === "moon");
    if (sun && moon) {
      // Fortune and Spirit are the sect pair: what befalls you and what you
      // do about it. Both need an Ascendant, so solar charts get neither.
      takePoint(
        partOfFortunePlacement(
          chart.houses.ascendant,
          sun.longitude,
          moon.longitude,
          chart.houses.cusps,
        ),
      );
      takePoint(
        partOfSpiritPlacement(
          chart.houses.ascendant,
          sun.longitude,
          moon.longitude,
          chart.houses.cusps,
        ),
      );
    }
  }

  // Degrees and stars. The decan of each light and of the Ascendant: the
  // ten degrees of the sign it stands in, and the planet whose face they
  // are. A solar chart keeps the Sun's (noon is at most half a degree off)
  // and drops the other two.
  const decanOf = (body: string, lords: DegreeLords | undefined): void => {
    if (!lords) return;
    take(
      `decan/${lords.sign}/${lords.decan.index}`,
      "decan",
      t("{body}: decan {n} of {sign}, the face of {planet}", {
        body,
        n: lords.decan.index,
        sign: w.name(lords.sign),
        planet: w.name(lords.decan.ruler),
      }),
    );
  };
  decanOf(w.name("sun"), lore.lords.sun);
  decanOf(w.name("moon"), lore.lords.moon);
  if (chart.houses !== null && !chart.isSolarChart) {
    decanOf(t("Ascendant"), degreeLords(chart.houses.ascendant));
  }

  // Fixed stars standing on a planet or an angle — one section per star,
  // tightest first, with everything it touches in the source line.
  const starTargets = new Map<string, { title: string; hits: string[] }>();
  const targetName = (key: string): string =>
    key === "ascendant" ? t("Ascendant") : key === "mc" ? t("Midheaven") : w.name(key);
  for (const c of [...lore.stars].sort((a, b) => a.orb - b.orb)) {
    const row = starTargets.get(c.star.id) ?? { title: c.star.name, hits: [] };
    row.hits.push(`${targetName(c.target)} (${degreeLabel(c.orb)})`);
    starTargets.set(c.star.id, row);
  }
  for (const [id, row] of [...starTargets].slice(0, MAX_STAR_SECTIONS)) {
    take(`fixed_star/${id}`, "star", t("Conjunct {targets}", { targets: row.hits.join(", ") }));
  }

  // The nakshatras of the Moon and the Ascendant — the two the tradition
  // reads first — on a chart shown in the sidereal zodiac, where the
  // mansions are counted. (chartNakshatras is empty for a tropical chart and
  // leaves out what a solar chart cannot know.)
  for (const row of chartNakshatras(chart)) {
    if (row.body !== "moon" && row.body !== "ascendant") continue;
    take(
      `nakshatra/${row.placement.nakshatra.id}`,
      "nakshatra",
      t("{body}: {nakshatra}, pada {pada}", {
        body: row.body === "moon" ? w.name("moon") : t("Ascendant"),
        nakshatra: t(row.placement.nakshatra.name),
        pada: row.placement.pada,
      }),
    );
  }

  const lifePathEntry = numero
    ? take(
        `life_path/${numero.lifePath}`,
        "life_path",
        w.master(t("Life Path {value}", { value: numero.lifePath }), numero.isMaster),
      )
    : null;

  // Name numbers mirror the Life Path source format; a null field means the
  // profile has no birth name, so the section is omitted without noise.
  if (numero?.destiny) {
    take(
      `destiny/${numero.destiny.value}`,
      "destiny",
      w.master(t("Destiny {value}", { value: numero.destiny.value }), numero.destiny.isMaster),
    );
  }
  if (numero?.soulUrge) {
    take(
      `soul_urge/${numero.soulUrge.value}`,
      "soul_urge",
      w.master(t("Soul Urge {value}", { value: numero.soulUrge.value }), numero.soulUrge.isMaster),
    );
  }

  if (elementEntry) {
    // The synthesis sentence is built around the entries' essence clauses,
    // so it is worded in their language: Hebrew only when every entry it
    // draws on has been translated, never a Hebrew frame around English
    // clauses.
    const parts = [elementEntry, modalityEntry, lifePathEntry].filter((e) => e !== null);
    const synthesisT = makeT(parts.every((e) => e.locale === "he") ? "he" : "en");
    sections.push({
      slot: "synthesis",
      key: null,
      title: synthesisT("Putting it together"),
      bodyMd: synthesizeReading({
        element: {
          name: dominance.dominant,
          title: elementEntry.title,
          essence: elementEntry.essence ?? "",
        },
        modality: modalityEntry
          ? {
              name: modality.dominant,
              title: modalityEntry.title,
              essence: modalityEntry.essence ?? "",
            }
          : null,
        lifePath:
          numero && lifePathEntry
            ? {
                value: numero.lifePath,
                isMaster: numero.isMaster,
                title: lifePathEntry.title,
                essence: lifePathEntry.essence ?? "",
              }
            : null,
      }, synthesisT),
      source: synthesisT("Dominant element × modality × Life Path"),
    });
  }

  return {
    contentVersion: index.version,
    snapshotContentVersion,
    stale: snapshotContentVersion !== index.version,
    dominance,
    modality,
    sections,
    missingKeys,
  };
}

/** A content entry as a component renders it. */
export interface EntryProse {
  title: string;
  bodyMd: string;
}

/** Authored prose for Chart → Shape & balance: the Jones shape, each
 *  leading hemisphere, and each element or mode with no planet at all. */
export interface ChartStatsProse {
  shape?: EntryProse;
  hemispheres: EntryProse[];
  lacks: EntryProse[];
}

export function resolveChartStatsProse(
  stats: Pick<ChartStats, "shape" | "hemispheres" | "elements" | "modalities">,
  index: ContentIndex = loadContentIndex(),
): ChartStatsProse {
  const get = (key: string): EntryProse | null => {
    const e = getEntry(index, key);
    return e ? { title: e.title, bodyMd: e.bodyMd } : null;
  };
  const present = (x: EntryProse | null): x is EntryProse => x !== null;
  const h = stats.hemispheres;
  return {
    shape: get(`chart_shape/${stats.shape.type}`) ?? undefined,
    hemispheres: [h?.eastWest, h?.northSouth]
      .filter((side): side is NonNullable<typeof side> => side != null)
      .map((side) => get(`hemisphere/${side}`))
      .filter(present),
    lacks: [
      ...stats.elements.missing.map((e) => get(`element_lack/${e}`)),
      ...stats.modalities.missing.map((m) => get(`modality_lack/${m}`)),
    ].filter(present),
  };
}

/** The eight moon-phase entries keyed "moon_phase/<phase>", for the client
 *  surfaces (Today, the almanac) that compute the phase in-browser. */
export function resolveMoonPhaseProse(
  index: ContentIndex = loadContentIndex(),
): Record<string, EntryProse> {
  const out: Record<string, EntryProse> = {};
  for (const segment of MOON_PHASE_SEGMENTS) {
    const e = getEntry(index, `moon_phase/${segment}`);
    if (e) out[e.key] = { title: e.title, bodyMd: e.bodyMd };
  }
  return out;
}
