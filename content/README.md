# AstralSync interpretation content library

The interpretation text is the product (PRD §5). This directory is the
versioned, open content library: Markdown entries keyed by placement, resolved
against stored snapshots at read time by `lib/content.ts`.

## Layout

```
content/
  README.md          this guide
  en/                one directory per language; keys are locale-free, so
                     localization means adding a sibling tree (e.g. es/)
    <category>/<file>.md
  he/                Hebrew (Mazal) library, Phase 2c — ASCII keys, Hebrew
                     titles and bodies; rendered RTL (LOCALE_DIRECTION)
```

The library is read once per server process and cached — restart `next dev`
to pick up edits.

## Keys

Every entry has a canonical key `category/segment[/segment…]`. The key is
derived from the file path: directories map verbatim, hyphens in the filename
become key segments.

| Category             | Key shape                        | Example file → key |
| -------------------- | -------------------------------- | ------------------ |
| `planet_in_sign`     | `planet_in_sign/<planet>/<sign>` | `planet_in_sign/sun-aries.md` → `planet_in_sign/sun/aries` |
| `planet_in_house`    | `planet_in_house/<planet>/<1-12>`| `planet_in_house/mars-7.md` |
| `aspect`             | `aspect/<a>/<b>/<type>`          | `aspect/sun-moon-square.md` |
| `angle_aspect`       | `angle_aspect/<planet>/<ascendant\|mc>/<type>` | `angle_aspect/venus-mc-trine.md` → `angle_aspect/venus/mc/trine` |
| `transit_angle_aspect` | `transit_angle_aspect/<transiter>/<angle>/<type>` | `transit_angle_aspect/saturn-ascendant-square.md` |
| `synastry_angle_aspect` | `synastry_angle_aspect/<planet>/<angle>/<type>` | `synastry_angle_aspect/venus-ascendant-conjunction.md` |
| `profection_year`    | `profection_year/<house 1-12>`   | `profection_year/5.md` |
| `progressed_sun_sign` | `progressed_sun_sign/<sign>`    | `progressed_sun_sign/taurus.md` |
| `progressed_asc_sign` | `progressed_asc_sign/<sign>`    | `progressed_asc_sign/virgo.md` |
| `progressed_moon_sign` | `progressed_moon_sign/<sign>`  | `progressed_moon_sign/cancer.md` |
| `zodiacal_releasing` | `zodiacal_releasing/<sign>`     | `zodiacal_releasing/capricorn.md` |
| `return_overview`    | `return_overview/<solar\|lunar\|jupiter\|saturn>` | `return_overview/saturn.md` |
| `solar_arc`          | `solar_arc/overview`             | `solar_arc/overview.md` |
| `ascendant_sign`     | `ascendant_sign/<sign>`          | `ascendant_sign/leo.md` |
| `mc_sign`            | `mc_sign/<sign>`                 | `mc_sign/leo.md` |
| `chart_pattern`      | `chart_pattern/<type>`           | `chart_pattern/t_square.md` |
| `natal_retrograde`   | `natal_retrograde/<planet>`      | `natal_retrograde/mercury.md` |
| `dignity`            | `dignity/<planet>/<state>`       | `dignity/saturn-domicile.md` → `dignity/saturn/domicile` |
| `decan`              | `decan/<sign>/<1-3>`             | `decan/leo-2.md` → `decan/leo/2` |
| `fixed_star`         | `fixed_star/<star id>`           | `fixed_star/deneb_algedi.md` |
| `nakshatra`          | `nakshatra/<id>`                 | `nakshatra/purva_phalguni.md` |
| `composite_in_sign`  | `composite_in_sign/<planet>/<sign>` | `composite_in_sign/sun-aries.md` |
| `point_in_sign`      | `point_in_sign/<point>/<sign>`   | `point_in_sign/north_node-aries.md` → `point_in_sign/north_node/aries` |
| `element_dominance`  | `element_dominance/<element>`    | `element_dominance/fire.md` |
| `modality_dominance` | `modality_dominance/<modality>`  | `modality_dominance/cardinal.md` |
| `life_path`          | `life_path/<n>`                  | `life_path/11.md` |
| `destiny`            | `destiny/<n>`                    | `destiny/5.md` |
| `soul_urge`          | `soul_urge/<n>`                  | `soul_urge/22.md` |
| `personal_year`      | `personal_year/<n>`              | `personal_year/9.md` |
| `pinnacle`           | `pinnacle/<n>`                   | `pinnacle/22.md` |
| `challenge`          | `challenge/<0-8>`                | `challenge/0.md` |
| `firdaria_lord`      | `firdaria_lord/<planet|node>`   | `firdaria_lord/north_node.md` |
| `solar_condition`    | `solar_condition/<cazimi|combust|under_beams>` | `solar_condition/under_beams.md` |
| `out_of_bounds`      | `out_of_bounds/overview`         | `out_of_bounds/overview.md` |
| `moon_phase`         | `moon_phase/<phase>`             | `moon_phase/waxing_gibbous.md` |
| `chart_shape`        | `chart_shape/<type>`             | `chart_shape/bucket.md` |
| `hemisphere`         | `hemisphere/<east|west|north|south>` | `hemisphere/east.md` |
| `element_lack`       | `element_lack/<element>`         | `element_lack/water.md` |
| `modality_lack`      | `modality_lack/<modality>`       | `modality_lack/fixed.md` |
| `mazal_month`        | `mazal_month/<month>`            | `mazal_month/nisan.md` |
| `day_planet`         | `day_planet/<planet>`            | `day_planet/saturn.md` |
| `hour_planet`        | `hour_planet/<planet>`           | `hour_planet/venus.md` |
| `sefer_yetzirah`     | `sefer_yetzirah/<month>`         | `sefer_yetzirah/adar.md` |
| `hebrew_date_gematria` | `hebrew_date_gematria/<n>`     | `hebrew_date_gematria/22.md` |
| `name_gematria`      | `name_gematria/<n>`              | `name_gematria/7.md` |

Planets, signs, elements, and modalities use the lowercase identifiers from
`@astralsync/astro-core` and `lib/dominance.ts`. The loader supports the full
taxonomy; unauthored keys degrade gracefully (the section is omitted).

**English scope (1817 entries):** `planet_in_sign` ×120
(all ten planets × 12 signs; outer-planet sign entries use generational
framing), `planet_in_house` ×120, `aspect` ×199 (39 full pairs across all
five types plus conjunction-only Sun–Mercury and Sun–Venus and
conjunction+sextile Mercury–Venus — the remaining partial combinations are
astronomically unreachable at natal orbs; the three outer–outer pairs
Uranus–Neptune, Uranus–Pluto, and Neptune–Pluto are deliberately
unauthored: they last for decades and are cohort-wide, not personal, and
the lint asserts the exclusion), `angle_aspect` ×100 (all ten planets ×
ASC/MC × five types — natal archetypes that double as fallback prose for
the transit and synastry angle surfaces), `transit_aspect` ×500 (every
transiter over every natal planet across all five types — same-planet keys
carry the planet's own return-cycle framing, and the fast movers are
written to their real durations: Moon contacts in hours, Sun/Mercury/Venus
in days, Mars in a week or two; directional keys, transiter first — never
sorted), `transit_angle_aspect` ×50 (the five slow
transiters × ASC/MC × five types), `synastry_aspect` ×140 (the full
sorted-pair matrix over Sun/Moon/Mercury/Venus/Mars/Jupiter/Saturn, same-planet
pairs included, across all five types), `synastry_angle_aspect` ×70 (the
seven relationship planets × the other chart's ASC/MC × five types),
`profection_year` ×12 (keyed by profected house; the profected sign and
year lord ride in the panel's explainer), `progressed_sun_sign`,
`progressed_asc_sign` and `progressed_moon_sign` ×12 each (developmental
chapter voice, not natal identity; the Moon's are ~2½-year emotional
chapters), `zodiacal_releasing` ×12 (a general period in each sign, its
length and ruler, written to read for either lot — Fortune's
circumstances or Spirit's actions), `return_overview` ×4 (solar/lunar/Jupiter/Saturn), `solar_arc`
×1 (a single directions overview — contacts echo the natal `aspect`
archetypes rather than a per-pair matrix), `firdaria_lord` ×9 (the seven
planets and the two nodes — the current major period's chapter on the
Cycles tab and each life event's sky), `solar_condition` ×3 (cazimi,
combust, under the beams) and `out_of_bounds` ×1 (planet-generic; the
planet rides in the source line under the reading's "Planetary condition"
heading — the Moon is left out on a solar chart), `moon_phase` ×8 (the
current sky's phase on Today and the almanac — a quality of the days, not
a natal reading), `chart_shape` ×7, `hemisphere` ×4, `element_lack` ×4
and `modality_lack` ×3 (Chart → Shape & balance, folded under each
summary line),
`ascendant_sign` ×12, `mc_sign` ×12, `chart_pattern` ×5 (stellium, grand
trine, t-square, grand cross, yod — prose is per-type and planet-generic;
the pattern's members ride in the section's source line),
`natal_retrograde` ×8 (Mercury–Pluto; the luminaries never retrograde),
`dignity` ×54 (the classical seven × domicile/exaltation/detriment/fall —
rendered under the reading's "Dignities" heading with the actual sign in
the source line — plus the degree-level states: triplicity, face and
peregrine for all seven and term for the five planets that hold terms;
there is no Sun or Moon "in its own term", and the lint says so),
`decan` ×36 (the three faces of each sign in the Chaldean order, written
to read for whichever of the Sun, Moon or Ascendant stands there) and
`fixed_star` ×52 (one per star of the catalogue in
`astro-core/fixedStars.ts`, keyed by its id; shown when the star is within
its orb of a planet or an angle — both under the reading's "Degrees &
stars" heading), `nakshatra` ×27 (the lunar mansions of the sidereal
zodiac, read for the Moon and the Ascendant under a "Nakshatras" heading —
only while charts are shown sidereally, Settings → Zodiac), `point_in_sign` ×60 (north node, south node, Lilith,
and the Lots of Fortune and Spirit × 12 signs; point segments use the
`PointName` identifiers from `astro-core/points.ts`. The Vertex and East
Point are deliberately unauthored — they are angles rather than points
with sign delineations, and `resolveReading` never emits them), `composite_in_sign` ×72 (the bond's
Sun/Moon/Mercury/Venus/Mars/Jupiter × 12 signs — relationship-voice prose shared by the
composite and Davison panels, which re-label the heading for their own
register), `life_path` / `destiny` / `soul_urge` ×12 each
(1–9, 11, 22, 33), `personal_year` and `pinnacle` ×12 each (the same
values; pinnacle prose never assumes which of the four chapters it is),
`challenge` ×9 (0–8 — a challenge is a difference of single digits, so
never 9 or a master; the lint asserts there is no `challenge/9`), `element_dominance` ×4, and `modality_dominance` ×3.
The reading renders sign and house sections for all ten planets —
Jupiter/Saturn with the placements, the outer three under a "Generational
backdrop" heading, houses for every planet with a placed house — plus the
eight tightest natal aspects, the four tightest angle aspects (houses
permitting), and a dignity section per dignified classical planet. Two
fallback chains degrade gracefully: the AI period
forecasts, Transits tab, and synastry page prefer `transit_aspect` /
`synastry_aspect` prose for pairs in play and fall back to the natal
`aspect` archetypes;
the angle surfaces likewise prefer `transit_angle_aspect` /
`synastry_angle_aspect` and fall back to the natal `angle_aspect`
archetypes, which cover all ten planets so every angle row finds prose.

**Hebrew scope (62 entries under `he/`, Phase 2c):** `mazal_month` ×12 (the
single `adar` entry covers Adar I/II), `day_planet` ×7 + `hour_planet` ×7
(Shabbat 156a temperaments), `sefer_yetzirah` ×12 (Gra recension per
Kaplan's edition — the same table as `packages/hebrew-core`),
`hebrew_date_gematria` ×12 and `name_gematria` ×12 (1–9, 11, 22, 33). Month
and planet segments use the `hebrew-core` keys (`HebrewMonthKey`,
`ClassicalPlanet`).

**Hebrew translations (1,453 entries under `he/`):** the natal core of the
English library and its transit texts, translated key for key — `planet_in_sign` ×120,
`planet_in_house` ×120, `aspect` ×199, `angle_aspect` ×100, `point_in_sign`
×60, `ascendant_sign` ×12, `mc_sign` ×12, `dignity` ×54, `decan` ×36, `fixed_star` ×52, `nakshatra` ×27, `chart_pattern` ×5,
`natal_retrograde` ×8, `solar_condition` ×3, `out_of_bounds` ×1,
`element_dominance` ×4, `modality_dominance` ×3, `life_path` / `destiny` /
`soul_urge` ×12 each, `personal_year` ×12, `pinnacle` ×12, `challenge` ×9,
`chart_shape` ×7, `hemisphere` ×4, `element_lack` ×4, `modality_lack` ×3,
`transit_aspect` ×500 and `transit_angle_aspect` ×50 — everything the natal
Reading, the Numerology tab, the Chart tab's Shape & balance, the Transits
tab and the "Your day" card show. A reader whose interface is Hebrew gets these in
Hebrew and every other category (synastry, composite, cycles, moon phases)
in English until it is translated: the loader falls back entry by entry
(`loadLocalizedIndex`). Rules, terms and title patterns are in
[TRANSLATING-he.md](TRANSLATING-he.md); the lint holds each finished
category complete and checks every translation against its original.

### Hebrew authoring notes

- Keys stay ASCII (they come from the snapshot); titles and bodies are
  Hebrew. The lint enforces Hebrew script in every `he/` body.
- Same voice rules as English, adapted: strengths **and** a friction point,
  actionable close, no fortune-telling. Gendered second person is avoided —
  use "ילידי החודש" / "מי שנולד…" phrasing instead.
- Traditional sources (Shabbat 156a, Sefer Yetzirah ch. 5, month/holiday
  symbolism) inform the ideas; the sentences are original, never copied.
- No `essence` field — the Hebrew reading composes sections directly and has
  no template-synthesis slot.

## Entry format

```markdown
---
key: planet_in_sign/sun/aries
title: Sun in Aries
essence: direct, self-igniting drive
---

Two to four paragraphs of body Markdown.
```

Frontmatter is flat `name: value` lines only — no nesting, quoting, or
arrays. Fields:

- `key` (required) — must match the file path; enforced by
  `lib/content.lint.test.ts`.
- `title` (required) — display heading.
- `essence` (required for `element_dominance`, `modality_dominance`, and
  `life_path`, optional elsewhere) — a short lowercase noun phrase consumed
  by the template synthesis (`lib/synthesis.ts`). It must read naturally after "giving you …"
  or "— …", e.g. `a researcher's need to understand before joining in`.

## Body Markdown subset

Paragraphs, `##` headings, `**bold**`, `*italic*`, and `-` lists only.
No raw HTML, no links. This matches the safe renderer in
`components/Markdown.tsx`; anything else will render as literal text.

## Voice

- **Original text only.** Public-domain astrology and numerology literature
  may inform the ideas; the sentences are written for this project, never
  copied.
- Second person, present tense, concrete. Describe tendencies and trade-offs,
  not fortunes: "you commit late but completely" beats "great things await".
- Every entry names both a strength and a friction point — flattery-only
  entries read as horoscope filler.
- 2–4 paragraphs, roughly 80–160 words. No headings needed at this length.
- Actionable close: the last sentence should give the reader something to do
  or watch for, mirroring the app's "show your work" ethos.

## Versioning

`CONTENT_VERSION` in `lib/versions.ts` is the library's version and is
stamped onto every snapshot at compute time. Readings always resolve against
the current tree; when a snapshot's stamp differs, the UI shows a provenance
note. Bump the constant on meaning-affecting rewrites; adding entries alone
needs no bump. History lives in git — if frozen historical trees are ever
needed, add `content/v2/…` and parameterize the loader root.
