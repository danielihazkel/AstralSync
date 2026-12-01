# AstralSync — Architecture

Technical design for v1 (local-first), derived from `AstralSync_PRD_v2.md` (v2.0). Task tracking lives in `TODO.md`.

## 1. Overview

AstralSync is a **single Next.js monolith** (App Router). UI, API routes, and all calculation logic run in one process. Natal chart computation is a few milliseconds of arithmetic — there is no computational load justifying separate services, so there are no microservices, no gateway, and no external runtime. One `npm run dev` (or one Docker container) starts everything, and everything runs offline at $0 cost.

```mermaid
flowchart LR
    UI[Next.js UI\nSVG wheel, onboarding, PWA] --> API[API routes]
    API --> AC[packages/astro-core]
    API --> NC[packages/numero-core]
    AC --> EPH[Ephemeris interface\nastronomy-engine]
    API --> DB[(MySQL\nvia Prisma)]
    API --> GEO[geo-tz + IANA tzdb]
    API --> CONTENT[content/ library]
```

## 2. Repository layout

```
AstralSync/
├── app/                    # Next.js App Router: pages + API routes
├── components/             # React components (chart wheel, onboarding, panels, Today)
├── packages/
│   ├── astro-core/         # Chart calculation — framework-free TypeScript
│   ├── hebrew-core/        # Hebrew calendar/mazalot/planetary hours — framework-free
│   └── numero-core/        # Numerology calculation — framework-free TypeScript
├── content/                # Versioned interpretation library (en/ + he/ Markdown)
├── prisma/                 # Schema + migrations
└── scripts/                # One-off tooling (GeoNames import, icon generation)
```

## 3. Module boundaries

- **`packages/astro-core`** and **`packages/numero-core`** contain all math. They are standalone TypeScript packages with **no Next.js or database imports** — pure functions from input contract to output JSON. This keeps them testable in isolation and portable (e.g., to client-side execution in Phase 3).
- **Ephemeris interface:** `astro-core` talks to a thin internal interface, implemented by `astronomy-engine` (MIT, pure JS, no data files, ~1 arcminute accuracy). A `swisseph` (AGPL) implementation can be swapped in later without touching anything else. Not built in v1.
- **API routes** are the only layer that touches the database and orchestrates: resolve location/timezone → call core packages → persist snapshot → attach content.
- **UI** renders exclusively from stored snapshot JSON — it never triggers recalculation.

### astro-core contract (the keystone interface — PRD §10)

- **Input:** UTC instant, latitude/longitude, house system (`placidus | whole_sign | equal`), time certainty (`exact | approx | unknown`)
- **Output:** snapshot JSON — per-planet `{ longitude, sign, house, retrograde }`, aspect list `{ pair, type, orb }`, house cusps, Ascendant/MC (nullable), engine name + version, and suppression/uncertainty flags
- Unknown time → **solar chart**: signs and aspects only; Ascendant, houses, and Moon degree precision suppressed with machine-readable reasons
- High latitude where Placidus degenerates → automatic Whole Sign fallback, recorded in the output

## 4. Data flow: compute once, read forever

1. Onboarding collects birth date, optional time, city (offline search), and shows the resolved UTC offset for confirmation/override.
2. On save, the server computes the astro and numero snapshots **exactly once** and stores them.
3. Every subsequent view renders from the stored JSON. **Zero recomputation** — the performance strategy is caching, not optimization (target < 200ms end-to-end for the one-time calculation).
4. **Immutability rule:** snapshots are write-once. Editing birth data (or changing house system) creates a *new* snapshot version; old versions are preserved.
5. **The one exception — transits (PRD §9):** the Transits tab recomputes current placements and cross aspects against the *latest* natal snapshot on every read (`GET /api/transits/[id]`, served `Cache-Control: no-store`). Nothing is persisted — the write-once guard is untouched because the flow never writes — and by design there are no offline transits: the tab shows a "needs a live connection" notice instead.
6. **Synastry follows the same ephemeral-read rule**, minus the liveness: `/synastry?a=&b=` recomputes cross aspects and mutual house overlays from the two profiles' *stored* latest snapshots on every view (`lib/synastry.ts`, called directly by the server page — no API route). The inputs are immutable, so the recompute is deterministic; nothing is persisted and no live ephemeris call is involved.
7. **AI period forecasts split the difference:** the period *data* (transit samples, ingresses/stations, aspect windows, Hebrew calendar days — `lib/forecast.ts`) is recomputed ephemerally like transits, but the generated *prose* is stored in `forecast`, cached per `(profile, mode, kind, periodStart)` — the unique key is the LLM cost control (one generation per period until explicitly discarded). Periods are keyed by **server-local civil dates** (single-user app: server tz == user tz; a tz change merely opens a new cache slot). Weeks start Sunday in both modes (the Hebrew week); the Western month is the civil month while the Hebrew month follows the Hebrew calendar. Hebrew forecast days use the **daytime mapping** (no sunset adjustment — needs no location) and omit planetary hours (no single instant/location exists for a period). Forecasts always run against the *latest* snapshot; a stored row remembers its `natal_version` and the UI flags staleness rather than auto-invalidating. The western daily forecast doubles as the Transits-tab AI reading.

## 5. Data model (MySQL, PRD §6)

Thirteen models; access pattern is "fetch profile and its snapshots by ID" — standard PK/FK indexing only.

- **`profile`** — display name, optional full birth name + script (`latin|hebrew|other`), birth date, nullable birth time, time certainty, city FK, lat/lng, IANA tz, UTC offset minutes, `offset_overridden`
- **`geo_city`** — imported once from GeoNames `cities15000` (~30k cities: name, ascii_name, country, admin1, lat/lng, population)
- **`astro_snapshot`** *(write-once)* — version, house system, `is_solar_chart`, Big Three columns, `placements_json`, `aspects_json`, engine + engine_version + content_version
- **`numero_snapshot`** *(write-once)* — version, system (`pythagorean|gematria`), life path / destiny / soul urge, `is_master_lp`, `derivation_json` (letter-by-letter)
- **`hebrew_snapshot`** *(write-once)* — version, sunset-adjusted Hebrew date, month key, day/hour planets, date gematria, plus the full `mazal_json` and `gematria_json` payloads
- **`reading`** — optional synthesis, generated once per snapshot pair; `generator` (`template|llm`), nullable model name
- **`forecast`** — AI period forecasts, unique per `(profile_id, mode, kind, period_start)` with `mode` (`western|hebrew`), `kind` (`day|week|month`); `natal_version` records the snapshot generated against (staleness flag, not part of the key). Not write-once: discard frees the slot for regeneration, like `reading`.
- **`synastry_reading`** — cached AI relationship reading, one slot per ordered profile pair; discardable like `forecast`.
- **`journal_entry`** — freely editable dated notes with `mood`, `tags_json`, and `sky_json` (the transit snapshot captured at save; body edits never recompute it, date edits do). Soft-deleted into the Trash.
- **`life_event`** — recorded milestones (`title`, `event_date`, `date_precision` day/month/year, `category`, `notes_md`), the input to the Life Story reading. The `journal_entry` stance: the user's own words, freely editable, soft-deleted.
- **`relationship`** — a saved pairing of two profiles (ordered `a_id < b_id` like `synastry_reading`), with a `kind`, optional label and note. Annotation, never a computed artifact; hard-deleted.
- **`reading_archive`** — a discarded `reading`, kept so "Discard" is undoable until the Trash is purged.

The `profile` row also carries installation-level state that is deliberately **not** versioned and **not** exported: `is_primary` ("this is me"), `tags_json`, `last_viewed_at` (which bounds the Today strip's per-profile scan), and `deleted_at`.

**Soft delete** is structural, not a convention: a Prisma client extension in `lib/db.ts` hides trashed `profile` and `journal_entry`/`life_event` rows from every ordinary read. It narrows a top-level `where` only — it never reaches a nested `include`, so an `include` that must exclude trashed rows spells the filter out (see `exportProfile`, and `lib/exportParity.test.ts` for the guard that keeps the export and import sides of that seam honest).

ORM: **Prisma** (first-class MySQL support; schema-as-migrations keeps a clean path to hosted MySQL/Postgres in Phase 3).

## 6. Geolocation & timezone pipeline (fully offline)

```
city name → geo_city LIKE/prefix query → lat/lng
lat/lng   → geo-tz → IANA timezone
IANA tz + birth moment → historical UTC offset (incl. DST)
```

No external APIs, no rate limits, no cost. **Known limitation surfaced in UI:** historical tz data before ~1970 is imperfect in every available database, so onboarding always displays the resolved offset and allows manual override (persisted as `offset_overridden`).

## 7. Interpretation content strategy

The math is solved; the text is the product (PRD §5). Content is a first-class, versioned deliverable:

- **Format:** Markdown files in `content/`, keyed by placement — natal (`planet_in_sign`, `planet_in_house`, `aspect`, `angle_aspect`, `ascendant_sign`, `mc_sign`, `chart_pattern`, `natal_retrograde`, `point_in_sign`, `element_dominance`, `modality_dominance`), predictive (`transit_aspect`, `transit_angle_aspect`, `profection_year`, `progressed_sun_sign`, `progressed_asc_sign`, `return_overview`), relational (`synastry_aspect`, `synastry_angle_aspect`), numerological (`life_path`, `destiny`, `soul_urge`), and the Hebrew (Mazal) categories under `content/he/`. See `content/README.md` for the full key table and scope.
- **Versioning:** snapshots record the `content_version` that rendered them.
- **v1 scope:** ~40 entries — Big Three + Life Path + element dominance. The schema supports the full matrix from day one; entries fill in incrementally.
- **Sourcing:** original authored text (informed by public-domain literature, never copied).
- **Optional LLM synthesis:** one combined reading per snapshot, generated once and stored in `reading` (Ollama locally, or an API by choice). **Off by default** — the app is fully functional without it.

## 8. Key decisions (ADR-lite)

| Decision | Choice | Over | Why |
| --- | --- | --- | --- |
| Architecture | Next.js monolith | Microservices (v1.0 PRD) | Calculation is milliseconds of math; one process, one command to run |
| Ephemeris | astronomy-engine (MIT) | Swiss Ephemeris (AGPL) | No data files, no native build, ~1′ accuracy — 10× better than astrology needs; swap path kept open |
| Geocoding | GeoNames in MySQL + geo-tz | Google Maps / Mapbox | Offline, free, no rate limits |
| Database | MySQL | PostgreSQL | Already installed locally; migrations keep the exit path open |
| ORM | Prisma | Drizzle | Both fine per PRD; Prisma chosen for maturity + migration tooling |
| Mobile | PWA, plus the same pages as an offline Android app (Capacitor, static export — `ANDROID.md`) | React Native | One codebase; a second native UI doubles work for no gain |
| Calculation site | Server-side (API route) | Client-side | Single source of truth for v1; pure-JS engine keeps client-side open for Phase 3 static hosting |
| Performance | Immutable write-once snapshots | Recompute + optimize | Compute once, read forever; editing creates a new version |

## 9. Testing strategy (PRD §8)

- **Golden chart tests** in `astro-core`: 10–15 reference charts with known published placements, asserting sign, house, and longitude within 1 arcminute of Swiss Ephemeris reference values. Further golden-style suites pin eclipses (NASA catalog events), planetary returns, the Part of Fortune, profections, and chart-pattern detection against synthetic and historical fixtures.
- **Required edge cases:** birth near midnight across a DST transition; high-latitude birth (Placidus → Whole Sign fallback); planet stationing (retrograde flag); sign-cusp Moon with approximate time; pre-1970 offset warning; Saturn's retrograde triple pass over a natal degree; snapshot invariance under the minor-aspect engine extension.
- **Numerology:** master numbers 11/22/33 preservation; Y-as-vowel rules documented and tested; Hebrew final letter forms in gematria.
- Core packages are framework-free, so all of the above runs as plain unit tests with no server or database.

## 10. Non-goals & phase gates

**Since shipped (originally Phase 2+ cuts):** synastry (bi-wheel, overlays, composite, Davison, group grid, saved relationships, AI reading), daily transits (plus the exactitude calendar, orb-window graph and "when is my next X" search), secondary/tertiary progressions and solar arc, solar/lunar/Jupiter/Saturn returns, annual profections, zodiacal releasing, firdaria, eclipses, chart patterns and whole-chart statistics, the Parts of Fortune and Spirit, Vertex/East Point, declinations and antiscia, essential dignities, eight house systems, opt-in minor aspects with per-browser orb settings, the Hebrew/Mazal layer, forecasts, the journal, life events and the Life Story reading, chart chat, the Today dashboard, the sky calendar and day almanac, the electional day picker, local notifications, a command palette, Trash/undo, and printable reports.

**Still out of scope (deliberate cuts):** React Native, user accounts/auth, cloud hosting/CDN, asteroids/Chiron (the fixed stars shipped in round 8 — `packages/astro-core/src/fixedStars.ts`; see `packages/astro-core/src/points.ts` for the Chiron rationale), sidereal zodiacs. (UI localization, once listed here, shipped: the interface is available in Hebrew, right-to-left — `lib/i18n`.)

**Phase 4 (public deployment gate):** authentication, hosted database, `@hebcal/core` GPL-2.0 license review, privacy hardening (encryption at rest, retention, GDPR-style deletion), per-route rate limiting, CI, error monitoring, security headers/CSP, client-side calculation re-evaluation. The AI generation routes carry an in-memory, single-process spend cap (`lib/generationLimiter.ts`); a multi-instance deployment needs a shared store. Privacy section §4.6 of the PRD must be revisited before any public deployment — exact birth data is near-identifying personal data; v1 stores it only on the local machine, names are optional, and every profile supports full JSON export and hard delete.
