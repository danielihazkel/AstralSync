import { describe, expect, it } from "vitest";
import {
  ANGLE_BODIES,
  FIXED_STARS,
  NAKSHATRAS,
  PLANETS,
  SIGNS,
  type Planet,
} from "@astralsync/astro-core";
import { DAY_PLANETS, HEBREW_MONTH_KEYS } from "@astralsync/hebrew-core";
import { ELEMENTS, MODALITIES } from "./dominance";
import {
  contentRoot,
  loadContentIndex,
  loadLocalizedIndex,
  type ContentCategory,
  type ContentEntry,
} from "./content";
import { MOON_PHASE_SEGMENTS } from "./contentKeys";

/**
 * Lint for the real shipped libraries under content/en and content/he —
 * every entry parses, keys match paths (enforced by the loader itself),
 * each locale's scope is complete, and bodies stay inside the safe Markdown
 * subset and size band (content/README.md).
 */

const index = loadContentIndex(contentRoot("en"));
const entries = [...index.entries.values()];
const heIndex = loadContentIndex(contentRoot("he"));
const heEntries = [...heIndex.entries.values()];

/** Categories written in Hebrew only (the Mazal library, Phase 2c). Every
 *  other Hebrew entry is a translation of the English entry with its key. */
const HEBREW_ONLY_CATEGORIES: ContentCategory[] = [
  "mazal_month",
  "day_planet",
  "hour_planet",
  "sefer_yetzirah",
  "hebrew_date_gematria",
  "name_gematria",
];
const heOriginals = heEntries.filter((e) => HEBREW_ONLY_CATEGORIES.includes(e.category));
const heTranslations = heEntries.filter((e) => !HEBREW_ONLY_CATEGORIES.includes(e.category));

/**
 * The translation ratchet. A category listed here is fully translated:
 * every English key in it must have a Hebrew entry, so a finished category
 * can never quietly lose one. Add a category in the commit that completes
 * it; until then its entries are welcome one at a time and readers get the
 * English text for the rest (loadLocalizedIndex).
 */
const HE_COMPLETE_CATEGORIES: ContentCategory[] = [
  "planet_in_sign",
  "point_in_sign",
  "planet_in_house",
  "aspect",
  "angle_aspect",
  "ascendant_sign",
  "mc_sign",
  "element_dominance",
  "modality_dominance",
  "life_path",
  "destiny",
  "soul_urge",
  "chart_shape",
  "hemisphere",
  "element_lack",
  "modality_lack",
  "dignity",
  "chart_pattern",
  "natal_retrograde",
  "solar_condition",
  "out_of_bounds",
  "personal_year",
  "pinnacle",
  "challenge",
  "transit_angle_aspect",
  "transit_aspect",
  "decan",
  "fixed_star",
  "nakshatra",
];

const paragraphsOf = (md: string) => md.split(/\n\s*\n/).filter((p) => p.trim() !== "");
const wordsOf = (md: string) => md.split(/\s+/).filter(Boolean).length;
const LIFE_PATHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 22, 33];
// Authored aspect prose covers the majors only; minor aspects (quincunx
// etc.) are read-time overlays with graceful prose fallback.
const MAJOR_ASPECT_TYPES = ["conjunction", "sextile", "square", "trine", "opposition"];

/** Transit prose: slow transiters over every natal planet, all types —
 *  same-planet keys are the planet's own return cycle (e.g. the Saturn
 *  return). Fast-mover transits stay on the natal-archetype fallback by
 *  design. */
const TRANSIT_ASPECT_TRANSITERS: Planet[] = [...PLANETS];
const TRANSIT_ASPECT_NATALS: Planet[] = [...PLANETS];
/** The slow transiters — still the only ones with transit_angle_aspect
 *  prose (fast movers cross an angle in hours to days; those rows keep the
 *  natal angle_aspect fallback by design). */
const TRANSIT_ANGLE_TRANSITERS: Planet[] = [
  "jupiter",
  "saturn",
  "uranus",
  "neptune",
  "pluto",
];

/**
 * Deliberately unauthored: outer–outer aspects last for decades and are
 * cohort-wide, not personal — a reading section for them would be filler.
 * The negative assertion below keeps this an explicit decision.
 */
const EXCLUDED_GENERATIONAL_PAIRS: [Planet, Planet][] = [
  ["uranus", "neptune"],
  ["uranus", "pluto"],
  ["neptune", "pluto"],
];

/** Pairs authored only at their astronomically reachable types. */
const PARTIAL_PAIRS: [Planet, Planet][] = [
  ["sun", "mercury"],
  ["sun", "venus"],
  ["mercury", "venus"],
];

/** Every other sorted PLANETS pair is authored across all five types. */
const FULL_ASPECT_PAIRS: [Planet, Planet][] = [];
for (let i = 0; i < PLANETS.length; i++) {
  for (let j = i + 1; j < PLANETS.length; j++) {
    const skip = [...EXCLUDED_GENERATIONAL_PAIRS, ...PARTIAL_PAIRS].some(
      ([a, b]) => a === PLANETS[i] && b === PLANETS[j],
    );
    if (!skip) FULL_ASPECT_PAIRS.push([PLANETS[i], PLANETS[j]]);
  }
}

/**
 * Pairs whose remaining types are astronomically unreachable at natal orbs
 * (Sun–Mercury max elongation ~28°, Sun–Venus ~47°, Mercury–Venus ~76°).
 */
const PARTIAL_ASPECT_KEYS = [
  "aspect/sun/mercury/conjunction",
  "aspect/sun/venus/conjunction",
  "aspect/mercury/venus/conjunction",
  "aspect/mercury/venus/sextile",
];

function entry(key: string): ContentEntry | null {
  return index.entries.get(key) ?? null;
}

function checkMarkdownSubset(list: ContentEntry[]) {
  for (const e of list) {
    expect(e.bodyMd, e.key).not.toMatch(/<[a-zA-Z/!]/); // no raw HTML
    expect(e.bodyMd, e.key).not.toMatch(/\]\(/); // no links
    expect(e.bodyMd, e.key).not.toMatch(/^#(?!#)/m); // no h1
  }
}

function checkSizeBand(list: ContentEntry[]) {
  for (const e of list) {
    const paragraphs = e.bodyMd.split(/\n\s*\n/).filter((p) => p.trim() !== "");
    expect(paragraphs.length, e.key).toBeGreaterThanOrEqual(2);
    expect(paragraphs.length, e.key).toBeLessThanOrEqual(4);
    const words = e.bodyMd.split(/\s+/).filter(Boolean).length;
    expect(words, e.key).toBeGreaterThanOrEqual(60);
    expect(words, e.key).toBeLessThanOrEqual(220);
  }
}

describe("content library lint", () => {
  it("contains exactly the 1817 entries", () => {
    // 120 planet-in-sign + 120 planet-in-house + 12 ascendant + 12 life
    // paths + 4 elements + 3 modalities + 199 natal aspects (39 full pairs
    // + 4 partials) + 100 angle aspects (10 planets x ASC/MC x 5 types)
    // + 500 transit aspects (all 10 transiters x 10 natal targets) + 50
    // transit angle aspects (5 slow transiters x ASC/MC x 5 types) + 12
    // destiny + 12 soul urge + 140 synastry aspects (28 sorted pairs over
    // 7 planets) + 70 synastry angle aspects (7 planets x ASC/MC x 5
    // types) + 12 MC signs + 5 chart patterns + 8 natal retrogrades + 28
    // dignities (classical seven x four states) + 60 points in sign
    // (nodes, Lilith, and the Lots of Fortune and Spirit x 12) + 72
    // composite sign placements (Sun/Moon/Mercury/Venus/Mars/Jupiter x 12)
    // + 12 profection years + 12 progressed Sun signs + 12 progressed ASC
    // signs + 12 progressed Moon signs + 12 releasing signs + 4 return
    // overviews + 1 solar-arc overview + 12 personal years + 12 pinnacles
    // (1–9 and the three masters each) + 9 challenges (0–8) + 9 firdaria
    // lords (seven planets and the nodes) + 3 solar conditions + 1
    // out-of-bounds overview + 8 moon phases + 7 chart shapes + 4
    // hemispheres + 4 element lacks + 3 modality lacks + 26 degree-level
    // dignities (triplicity, face and peregrine for the classical seven;
    // term for the five planets that hold terms) + 36 decans + 52 fixed
    // stars + 27 nakshatras.
    expect(entries).toHaveLength(1817);
  });

  it("covers every planet in every sign", () => {
    for (const planet of PLANETS) {
      for (const sign of SIGNS) {
        expect(
          entry(`planet_in_sign/${planet}/${sign}`),
          `${planet}/${sign}`,
        ).not.toBeNull();
      }
    }
  });

  it("covers every planet in every house", () => {
    for (const planet of PLANETS) {
      for (let house = 1; house <= 12; house++) {
        expect(
          entry(`planet_in_house/${planet}/${house}`),
          `${planet}/${house}`,
        ).not.toBeNull();
      }
    }
  });

  it("covers every Ascendant sign", () => {
    for (const sign of SIGNS) {
      expect(entry(`ascendant_sign/${sign}`), sign).not.toBeNull();
    }
  });

  it("covers every Midheaven sign", () => {
    for (const sign of SIGNS) {
      expect(entry(`mc_sign/${sign}`), sign).not.toBeNull();
    }
    expect(entries.filter((e) => e.category === "mc_sign")).toHaveLength(12);
  });

  it("covers every chart pattern type", () => {
    const PATTERN_TYPES = [
      "stellium",
      "grand_trine",
      "t_square",
      "grand_cross",
      "yod",
    ];
    for (const type of PATTERN_TYPES) {
      expect(entry(`chart_pattern/${type}`), type).not.toBeNull();
    }
    expect(entries.filter((e) => e.category === "chart_pattern")).toHaveLength(
      PATTERN_TYPES.length,
    );
  });

  it("covers every natal retrograde except the luminaries", () => {
    const RETRO_PLANETS = PLANETS.filter((p) => p !== "sun" && p !== "moon");
    for (const planet of RETRO_PLANETS) {
      expect(entry(`natal_retrograde/${planet}`), planet).not.toBeNull();
    }
    expect(
      entries.filter((e) => e.category === "natal_retrograde"),
    ).toHaveLength(8);
  });

  it("covers every point in every sign", () => {
    // The Vertex and East Point are deliberately absent: they are angles,
    // not points with sign delineations, and lib/content.ts never resolves
    // them into the reading (see POINT_LABELS there).
    const POINTS = [
      "north_node",
      "south_node",
      "lilith",
      "part_of_fortune",
      "part_of_spirit",
    ];
    for (const point of POINTS) {
      for (const sign of SIGNS) {
        expect(
          entry(`point_in_sign/${point}/${sign}`),
          `${point}/${sign}`,
        ).not.toBeNull();
      }
    }
    expect(entries.filter((e) => e.category === "point_in_sign")).toHaveLength(
      POINTS.length * SIGNS.length,
    );
  });

  it("covers every Life Path including masters", () => {
    for (const n of LIFE_PATHS) {
      expect(entry(`life_path/${n}`), `life_path/${n}`).not.toBeNull();
    }
  });

  it("covers every Destiny and Soul Urge number including masters", () => {
    for (const n of LIFE_PATHS) {
      expect(entry(`destiny/${n}`), `destiny/${n}`).not.toBeNull();
      expect(entry(`soul_urge/${n}`), `soul_urge/${n}`).not.toBeNull();
    }
  });

  it("covers every personal year and pinnacle including masters, and every challenge", () => {
    for (const n of LIFE_PATHS) {
      expect(entry(`personal_year/${n}`), `personal_year/${n}`).not.toBeNull();
      expect(entry(`pinnacle/${n}`), `pinnacle/${n}`).not.toBeNull();
    }
    // A challenge is a difference of single digits: 0–8, never 9 or a master.
    for (let n = 0; n <= 8; n++) {
      expect(entry(`challenge/${n}`), `challenge/${n}`).not.toBeNull();
    }
    expect(entry("challenge/9")).toBeNull();
  });

  it("covers the full relationship-planet synastry matrix", () => {
    // Every sorted pair (PLANETS order, same-planet pairs included) among
    // the relationship planets — the personal four plus Mercury
    // (communication), Jupiter (generosity, shared faith) and Saturn
    // (commitment) — across all five types.
    const SYNASTRY_PLANETS: Planet[] = [
      "sun",
      "moon",
      "mercury",
      "venus",
      "mars",
      "jupiter",
      "saturn",
    ];
    let expected = 0;
    for (let i = 0; i < SYNASTRY_PLANETS.length; i++) {
      for (let j = i; j < SYNASTRY_PLANETS.length; j++) {
        for (const type of MAJOR_ASPECT_TYPES) {
          const key = `synastry_aspect/${SYNASTRY_PLANETS[i]}/${SYNASTRY_PLANETS[j]}/${type}`;
          expect(entry(key), key).not.toBeNull();
          expected++;
        }
      }
    }
    expect(entries.filter((e) => e.category === "synastry_aspect")).toHaveLength(
      expected,
    );
  });

  it("covers the Cycles categories: profections, progressed signs, returns", () => {
    for (let house = 1; house <= 12; house++) {
      expect(entry(`profection_year/${house}`), `house ${house}`).not.toBeNull();
    }
    for (const sign of SIGNS) {
      expect(entry(`progressed_sun_sign/${sign}`), sign).not.toBeNull();
      expect(entry(`progressed_asc_sign/${sign}`), sign).not.toBeNull();
      expect(entry(`progressed_moon_sign/${sign}`), sign).not.toBeNull();
      expect(entry(`zodiacal_releasing/${sign}`), sign).not.toBeNull();
    }
    for (const kind of ["solar", "lunar", "jupiter", "saturn"]) {
      expect(entry(`return_overview/${kind}`), kind).not.toBeNull();
    }
    expect(entries.filter((e) => e.category === "profection_year")).toHaveLength(12);
    expect(entries.filter((e) => e.category === "progressed_sun_sign")).toHaveLength(12);
    expect(entries.filter((e) => e.category === "progressed_asc_sign")).toHaveLength(12);
    expect(entries.filter((e) => e.category === "progressed_moon_sign")).toHaveLength(12);
    expect(entries.filter((e) => e.category === "zodiacal_releasing")).toHaveLength(12);
    expect(entries.filter((e) => e.category === "return_overview")).toHaveLength(4);
    expect(entry("solar_arc/overview")).not.toBeNull();
    expect(entries.filter((e) => e.category === "solar_arc")).toHaveLength(1);
  });

  it("covers the round-6 categories: firdaria lords, conditions, phases, shapes", () => {
    for (const lord of [...PLANETS.slice(0, 7), "north_node", "south_node"]) {
      expect(entry(`firdaria_lord/${lord}`), lord).not.toBeNull();
    }
    for (const c of ["cazimi", "combust", "under_beams"]) {
      expect(entry(`solar_condition/${c}`), c).not.toBeNull();
    }
    expect(entry("out_of_bounds/overview")).not.toBeNull();
    for (const phase of MOON_PHASE_SEGMENTS) {
      expect(entry(`moon_phase/${phase}`), phase).not.toBeNull();
    }
    for (const shape of ["bundle", "bowl", "bucket", "locomotive", "seesaw", "splay", "splash"]) {
      expect(entry(`chart_shape/${shape}`), shape).not.toBeNull();
    }
    for (const side of ["east", "west", "north", "south"]) {
      expect(entry(`hemisphere/${side}`), side).not.toBeNull();
    }
    for (const element of ELEMENTS) {
      expect(entry(`element_lack/${element}`), element).not.toBeNull();
    }
    for (const modality of MODALITIES) {
      expect(entry(`modality_lack/${modality}`), modality).not.toBeNull();
    }
  });

  it("covers every element dominance", () => {
    for (const element of ELEMENTS) {
      expect(entry(`element_dominance/${element}`), element).not.toBeNull();
    }
  });

  it("covers every modality dominance", () => {
    for (const modality of MODALITIES) {
      expect(entry(`modality_dominance/${modality}`), modality).not.toBeNull();
    }
  });

  it("covers the transit aspect matrix (all natal targets)", () => {
    for (const transiter of TRANSIT_ASPECT_TRANSITERS) {
      for (const natal of TRANSIT_ASPECT_NATALS) {
        for (const type of MAJOR_ASPECT_TYPES) {
          const key = `transit_aspect/${transiter}/${natal}/${type}`;
          expect(entry(key), key).not.toBeNull();
        }
      }
    }
    expect(entries.filter((e) => e.category === "transit_aspect")).toHaveLength(
      TRANSIT_ASPECT_TRANSITERS.length *
        TRANSIT_ASPECT_NATALS.length *
        MAJOR_ASPECT_TYPES.length,
    );
  });

  it("covers the natal aspect matrix (all reachable pairs)", () => {
    for (const [a, b] of FULL_ASPECT_PAIRS) {
      for (const type of MAJOR_ASPECT_TYPES) {
        expect(entry(`aspect/${a}/${b}/${type}`), `${a}/${b}/${type}`).not.toBeNull();
      }
    }
    for (const key of PARTIAL_ASPECT_KEYS) {
      expect(entry(key), key).not.toBeNull();
    }
    // The outer–outer exclusion is a decision, not a gap — assert it holds.
    for (const [a, b] of EXCLUDED_GENERATIONAL_PAIRS) {
      for (const type of MAJOR_ASPECT_TYPES) {
        expect(
          entry(`aspect/${a}/${b}/${type}`),
          `${a}/${b}/${type} is deliberately unauthored`,
        ).toBeNull();
      }
    }
    const authored = entries.filter((e) => e.category === "aspect");
    expect(authored).toHaveLength(
      FULL_ASPECT_PAIRS.length * MAJOR_ASPECT_TYPES.length + PARTIAL_ASPECT_KEYS.length,
    );
  });

  it("covers the synastry angle-aspect matrix (seven planets, both angles)", () => {
    const SYNASTRY_ANGLE_PLANETS: Planet[] = [
      "sun",
      "moon",
      "mercury",
      "venus",
      "mars",
      "jupiter",
      "saturn",
    ];
    for (const planet of SYNASTRY_ANGLE_PLANETS) {
      for (const angle of ANGLE_BODIES) {
        for (const type of MAJOR_ASPECT_TYPES) {
          const key = `synastry_angle_aspect/${planet}/${angle}/${type}`;
          expect(entry(key), key).not.toBeNull();
        }
      }
    }
    expect(
      entries.filter((e) => e.category === "synastry_angle_aspect"),
    ).toHaveLength(
      SYNASTRY_ANGLE_PLANETS.length *
        ANGLE_BODIES.length *
        MAJOR_ASPECT_TYPES.length,
    );
  });

  it("covers the transit angle-aspect matrix (slow transiters, both angles)", () => {
    for (const transiter of TRANSIT_ANGLE_TRANSITERS) {
      for (const angle of ANGLE_BODIES) {
        for (const type of MAJOR_ASPECT_TYPES) {
          const key = `transit_angle_aspect/${transiter}/${angle}/${type}`;
          expect(entry(key), key).not.toBeNull();
        }
      }
    }
    expect(
      entries.filter((e) => e.category === "transit_angle_aspect"),
    ).toHaveLength(
      TRANSIT_ANGLE_TRANSITERS.length *
        ANGLE_BODIES.length *
        MAJOR_ASPECT_TYPES.length,
    );
  });

  it("covers the dignity matrix (classical seven, four states)", () => {
    const CLASSICAL = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn"];
    const STATES = ["domicile", "exaltation", "detriment", "fall"];
    for (const planet of CLASSICAL) {
      for (const state of STATES) {
        expect(entry(`dignity/${planet}/${state}`), `${planet}/${state}`).not.toBeNull();
      }
    }
    // The degree-level states. The lights hold no terms, so there is no
    // such thing as the Sun or the Moon in its own term.
    const MINOR = ["triplicity", "face", "peregrine"];
    const TERM_HOLDERS = ["mercury", "venus", "mars", "jupiter", "saturn"];
    for (const planet of CLASSICAL) {
      for (const state of MINOR) {
        expect(entry(`dignity/${planet}/${state}`), `${planet}/${state}`).not.toBeNull();
      }
    }
    for (const planet of TERM_HOLDERS) {
      expect(entry(`dignity/${planet}/term`), `${planet}/term`).not.toBeNull();
    }
    expect(entry("dignity/sun/term")).toBeNull();
    expect(entry("dignity/moon/term")).toBeNull();
    expect(entries.filter((e) => e.category === "dignity")).toHaveLength(
      CLASSICAL.length * (STATES.length + MINOR.length) + TERM_HOLDERS.length,
    );
  });

  it("covers the 36 decans", () => {
    for (const sign of SIGNS) {
      for (const n of [1, 2, 3]) {
        expect(entry(`decan/${sign}/${n}`), `${sign}/${n}`).not.toBeNull();
      }
    }
    expect(entries.filter((e) => e.category === "decan")).toHaveLength(36);
  });

  it("covers the 27 nakshatras", () => {
    for (const n of NAKSHATRAS) {
      expect(entry(`nakshatra/${n.id}`), n.id).not.toBeNull();
    }
    expect(entries.filter((e) => e.category === "nakshatra")).toHaveLength(27);
  });

  it("has an entry for every star of the catalogue, and no other", () => {
    for (const star of FIXED_STARS) {
      expect(entry(`fixed_star/${star.id}`), star.id).not.toBeNull();
    }
    expect(entries.filter((e) => e.category === "fixed_star")).toHaveLength(
      FIXED_STARS.length,
    );
  });

  it("covers composite sign placements for the relationship planets", () => {
    const RELATIONSHIP = ["sun", "moon", "mercury", "venus", "mars", "jupiter"];
    for (const planet of RELATIONSHIP) {
      for (const sign of SIGNS) {
        expect(
          entry(`composite_in_sign/${planet}/${sign}`),
          `${planet}/${sign}`,
        ).not.toBeNull();
      }
    }
    expect(entries.filter((e) => e.category === "composite_in_sign")).toHaveLength(
      RELATIONSHIP.length * SIGNS.length,
    );
  });

  it("covers the natal angle-aspect matrix (every planet, both angles)", () => {
    for (const planet of PLANETS) {
      for (const angle of ANGLE_BODIES) {
        for (const type of MAJOR_ASPECT_TYPES) {
          const key = `angle_aspect/${planet}/${angle}/${type}`;
          expect(entry(key), key).not.toBeNull();
        }
      }
    }
    expect(entries.filter((e) => e.category === "angle_aspect")).toHaveLength(
      PLANETS.length * ANGLE_BODIES.length * MAJOR_ASPECT_TYPES.length,
    );
  });

  it("orders every aspect key's pair canonically (PLANETS order)", () => {
    for (const e of entries) {
      if (e.category !== "aspect") continue;
      const [, a, b] = e.key.split("/");
      expect(
        PLANETS.indexOf(a as Planet),
        e.key,
      ).toBeLessThan(PLANETS.indexOf(b as Planet));
    }
  });

  it("has a synthesis essence on every element, modality, and life path entry", () => {
    const synthesized = ["element_dominance", "modality_dominance", "life_path"];
    for (const e of entries) {
      if (!synthesized.includes(e.category)) continue;
      expect(e.essence, e.key).toBeTruthy();
      // Must read naturally after "giving you …" — lowercase noun phrase,
      // no trailing period.
      expect(e.essence, e.key).toMatch(/^[a-z]/);
      expect(e.essence, e.key).not.toMatch(/\.$/);
    }
  });

  it("keeps bodies inside the safe Markdown subset", () => {
    checkMarkdownSubset(entries);
  });

  it("keeps bodies in the authored size band (2–4 paragraphs, 60–220 words)", () => {
    checkSizeBand(entries);
  });
});

describe("Hebrew content library lint (content/he, Phase 2c)", () => {
  const heEntry = (key: string): ContentEntry | null =>
    heIndex.entries.get(key) ?? null;

  it("contains exactly the 62 Hebrew-only entries", () => {
    // 12 mazal_month + 7 day_planet + 7 hour_planet + 12 sefer_yetzirah
    // + 12 hebrew_date_gematria + 12 name_gematria.
    expect(heOriginals).toHaveLength(62);
  });

  it("covers every month in mazal_month and sefer_yetzirah", () => {
    for (const month of HEBREW_MONTH_KEYS) {
      expect(heEntry(`mazal_month/${month}`), month).not.toBeNull();
      expect(heEntry(`sefer_yetzirah/${month}`), month).not.toBeNull();
    }
  });

  it("covers every classical planet in day_planet and hour_planet", () => {
    for (const planet of DAY_PLANETS) {
      expect(heEntry(`day_planet/${planet}`), planet).not.toBeNull();
      expect(heEntry(`hour_planet/${planet}`), planet).not.toBeNull();
    }
  });

  it("covers every number including masters in both gematria categories", () => {
    for (const n of LIFE_PATHS) {
      expect(heEntry(`hebrew_date_gematria/${n}`), `date/${n}`).not.toBeNull();
      expect(heEntry(`name_gematria/${n}`), `name/${n}`).not.toBeNull();
    }
  });

  it("writes every title and body in Hebrew script", () => {
    for (const e of heEntries) {
      expect(e.title, e.key).toMatch(/[֐-׿]/);
      expect(e.bodyMd, e.key).toMatch(/[֐-׿]/);
    }
  });

  it("keeps bodies inside the safe Markdown subset", () => {
    checkMarkdownSubset(heEntries);
  });

  it("keeps bodies in the authored size band (2–4 paragraphs, 60–220 words)", () => {
    checkSizeBand(heOriginals);
  });
});

describe("Hebrew translations of the English library", () => {
  it("translate only keys that exist in English", () => {
    const orphans = heTranslations.filter((e) => entry(e.key) === null).map((e) => e.key);
    expect(orphans).toEqual([]);
  });

  it("keep every finished category complete", () => {
    const missing = entries
      .filter((e) => HE_COMPLETE_CATEGORIES.includes(e.category))
      .filter((e) => !heIndex.entries.has(e.key))
      .map((e) => e.key);
    expect(missing).toEqual([]);
  });

  it("list a category as finished only once it is", () => {
    // The reverse guard: a fully translated category that is not on the
    // ratchet list is unprotected.
    const translated = new Set(heTranslations.map((e) => e.category));
    const done = [...translated].filter((category) =>
      entries.filter((e) => e.category === category).every((e) => heIndex.entries.has(e.key)),
    );
    expect(done.filter((c) => !HE_COMPLETE_CATEGORIES.includes(c))).toEqual([]);
  });

  it("follow the English entry's shape", () => {
    for (const he of heTranslations) {
      const en = entry(he.key);
      if (!en) continue; // reported by the orphan test
      // Same paragraphs, so the two read as the same piece.
      expect(paragraphsOf(he.bodyMd).length, he.key).toBe(paragraphsOf(en.bodyMd).length);
      // Hebrew runs shorter than English (no articles, fused prepositions)
      // but a translation far outside this band has lost or added content.
      const ratio = wordsOf(he.bodyMd) / wordsOf(en.bodyMd);
      expect(ratio, he.key).toBeGreaterThanOrEqual(0.55);
      expect(ratio, he.key).toBeLessThanOrEqual(1.25);
      // The synthesis template needs an essence wherever English has one.
      expect(he.essence === null, he.key).toBe(en.essence === null);
    }
  });

  it("serve Hebrew where it exists and English where it does not", () => {
    const he = loadLocalizedIndex("he");
    const en = loadLocalizedIndex("en");
    expect(he.lang).toBe("he");
    expect(en.lang).toBe("en");
    // Every key is present for both readers.
    expect(he.entries.size).toBe(en.entries.size);
    expect(he.entries.size).toBe(entries.length + heOriginals.length);
    for (const [key, e] of he.entries) {
      expect(e.locale, key).toBe(heIndex.entries.has(key) ? "he" : "en");
    }
    for (const [key, e] of en.entries) {
      expect(e.locale, key).toBe(index.entries.has(key) ? "en" : "he");
    }
    // The Mazal library reaches an English reader in Hebrew; a synastry
    // entry (not translated yet) reaches a Hebrew reader in English. When
    // synastry is translated, point this at whatever is still English — or
    // drop it once nothing is.
    expect(en.entries.get("mazal_month/nisan")?.locale).toBe("he");
    expect(he.entries.get("synastry_aspect/jupiter/jupiter/conjunction")?.locale).toBe("en");
    expect(loadLocalizedIndex("he")).toBe(he);
  });
});
