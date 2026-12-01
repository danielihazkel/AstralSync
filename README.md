# ✶ AstralSync

Natal charts, Hebrew astrology, and numerology — **computed once, stored
forever, fully offline**.

AstralSync is a local-first web app that computes a natal (birth) chart, a
Mazal (Hebrew astrology) profile, and a numerology profile from your birth
data, stores the result as an immutable snapshot in your own database, and
never talks to an external service. On top of those stored snapshots it
derives everything time-based — transits, returns, progressions, forecasts,
synastry — fresh on every read. It installs as a PWA, and charts you have
viewed remain readable with no network at all. The same app also builds as
an **Android app** that keeps everything on the phone and needs no server
(see [ANDROID.md](ANDROID.md)), and the interface is available in English
and in Hebrew, right-to-left (Settings → Language).

Everything runs on your machine: the ephemeris math (`astronomy-engine`), the
Hebrew calendar (`@hebcal/core`), city search (imported GeoNames data),
timezone resolution (`geo-tz` + the IANA database), the astrocartography
world map (Natural Earth, public domain, baked into the repo), and the
interpretation library (1645 Markdown files in this repo). The only optional network feature
is the AI synthesis layer, which is **off by default** and can point at a
local Ollama server.

## Requirements

- **Node.js 20.9+** (matches `engines` in package.json)
- **MySQL 8** running locally
- npm (the repo uses npm workspaces)

## First-time setup

```bash
npm install

# 1. Point the app at your MySQL server
cp .env.example .env          # then edit DATABASE_URL

# 2. Create the database schema
npm run db:migrate

# 3. Import the offline city database (~34k cities, one-time, idempotent)
npm run geo:import
```

`geo:import` downloads the GeoNames `cities15000` dataset (CC-BY) once and
loads it into the `geo_city` table — after that, city search is fully offline.

## Running

| Command | What it does |
|---|---|
| `npm run dev` | Development server at `http://localhost:3000` (service worker disabled) |
| `npm run build` && `npm start` | Production server — use this to test PWA install/offline |
| `npm test` | Full Vitest suite (engines, timezone edge cases, UI geometry, content lint, PWA) |
| `npm run lint` / `npm run typecheck` | ESLint (with jsx-a11y) / native TypeScript check |
| `npm run db:migrate` | Development: create and apply migrations (`prisma migrate dev` — may offer to **reset** the database when it detects drift; never run it against data you care about without a backup) |
| `npm run db:deploy` | Apply pending migrations only, never resetting (`prisma migrate deploy`) — the one to use on a database holding real data |
| `npm run geo:import` | (Re-)import GeoNames cities; already-imported rows are skipped |
| `npm run icons:generate` | Re-rasterize `app/icon.svg` into the committed PNG icons (only needed if the SVG changes) |

## Backups

Everything personal lives in the MySQL database, so back it up before
upgrading or migrating:

```bash
# A full dump, schema and data (adjust user and database name to your .env)
mysqldump -u root -p --single-transaction --routines astralsync > astralsync-$(date +%F).sql

# Restore into an empty database
mysql -u root -p astralsync < astralsync-2026-10-18.sql
```

The in-app export (**Settings → Your data → Export all**) is the portable
alternative: one JSON file with every profile, chart version, reading, cached
AI forecast and synastry reading, journal note, life event and saved
relationship, which **Import** restores on any installation. Importing a file
whose profiles are already here asks whether to skip them or import copies.

## Using the app

### The home page

The **Today dashboard** at the top is computed entirely in your browser (it
works offline and survives midnight): current Moon sign, phase and
void-of-course status, the Hebrew date and month mazal, the current planetary
hour (set a home location once), planets stationing this week, eclipses
peaking in the next five weeks, and the tightest live transits to each saved
profile — with the Moon phase's reading folded under it, the day's Jewish
observances (rolling over at sunset with the Hebrew date), and any Hebrew
anniversary or yahrzeit of a recorded life event. Chart names, dates and the
upcoming week link straight into that chart's Transits tab for the day.
Below it: the profile list (search + sort) and the synastry pair picker.

### Creating a profile (onboarding)

**New profile** in the header walks you through six steps:

1. **Birth date** — pre-1970 dates get a warning that historical UTC offsets
   are less reliable, with a nudge toward the manual override below.
2. **Birth time** — *exact*, *approximate*, or *unknown*. Approximate time
   flags time-sensitive placements with uncertainty badges; unknown time
   produces a **solar chart** (planets in signs + aspects only — the app
   explains exactly what is suppressed and why).
3. **Birth place** — offline prefix search over the imported city database;
   results are population-ranked and carry their IANA timezone. Coordinates
   can also be entered manually.
4. **UTC offset review** — the app resolves the historical offset for your
   birth moment (DST gaps and folds handled); you can override it manually,
   and the override is recorded on the snapshot.
5. **Birth names** (optional) — a Latin/transliterated name powers the
   Pythagorean Destiny and Soul Urge numbers; a Hebrew name powers gematria
   and the Mazal reading. Either, both, or neither.
6. **Review & create** — the chart is computed **exactly once**, here.

### Viewing a profile — ten tabs in four sections

The tab bar opens on four sections — **Natal** (Chart, Reading, Details),
**Names & Mazal** (Numerology, Mazal), **Timing** (Transits, Cycles,
Forecast) and **Personal** (Journal, Life events) — and shows the open
section's tabs beneath. `?tab=` links and the `1`–`9` keys still reach
every tab directly. Unsent journal and life-event drafts are kept per
profile in the browser, so switching tabs never loses them. A new chart
opens with a one-time pointer to the Reading, Transits and Forecast tabs,
and the first chart on an installation is marked primary automatically.

- **Chart** — an interactive SVG wheel: houses, signs, planetary glyphs,
  aspect chords, retrograde markers, plus the calculated points (lunar nodes
  true/mean, Lilith, the Parts of Fortune and Spirit, the Vertex and East
  Point) and an optional dashed overlay of tight minor aspects. Detected **chart patterns** (stelliums, grand trines,
  t-squares, grand crosses, yods) are listed under the wheel, followed by a
  **Shape & balance** card: the Jones chart shape (bundle, bowl, bucket,
  locomotive, seesaw, splay, splash), hemisphere emphasis, missing or weak
  elements and modalities, the dispositor tree (final dispositor, mutual
  receptions) and a house-rulers table. A **Wheel | Table** switch renders
  the same data as accessible placement and aspect tables. The wheel downloads as SVG or PNG — and shares directly on devices
  where the Web Share API accepts files.
- **Reading** — interpretation assembled from the in-repo content library:
  all ten planets in sign and house (the outer planets grouped as the
  generational backdrop), angles, the tightest aspects, patterns, dominance,
  retrogrades, points, and numerology — plus the optional stored AI
  synthesis.
- **Numerology** — Life Path, Destiny, and Soul Urge with the full
  letter-by-letter derivation ("show your work"); master numbers 11/22/33 are
  never reduced. Below them, **your cycles now**: the personal year, month
  and day, the nine years ahead, and the four pinnacles with their
  challenges — the current chapter marked, with its prose.
- **Mazal** — the Hebrew layer: sunset-adjusted Hebrew birth date and the
  next Hebrew birthday, month mazal, day and hour planets (Shabbat 156a),
  Sefer Yetzirah correspondences, date and name gematria — with RTL Hebrew
  sources and an optional English AI synthesis.
- **Transits** — live positions against the natal chart with per-aspect
  prose, a transit bi-wheel, and adjustable orbs (see settings below). A
  date picker pins the whole view to any day in the engine's range, so
  “what was hitting my chart then?” is a question you can ask; a
  **Calendar** view lists exact perfection dates, ingresses, stations, and
  eclipses over any range up to three months, exportable as an `.ics` file;
  a **Graph** view draws each contact's in-orb window across the month
  (entry → exact → exit, retrograde passes tagged) as a timeline per natal
  planet.
- **Cycles** — pinnable to any date, like Transits — the annual profection
  (year lord), **zodiacal releasing**
  from the Lots of Fortune and Spirit (general and sub-periods at 360-day
  years, loosing of the bond, peak periods), secondary progressions
  (against the natal wheel or as a standalone progressed chart with
  progressed houses, plus the progressed lunation phase and its next
  turning points), tertiary progressions (a day per lunar month), the
  current lunar and solar return charts, and
  **Jupiter & Saturn returns** (last/next exact dates, retrograde multi-pass
  notes, the return chart).
- **Forecast** — the day / week / month computed from the ephemeris, in a
  Western mode (Moon spans, ingresses, stations, eclipses against your chart,
  the strongest contacts with their prose) and a Hebrew mode (the month's
  mazal, letter, tribe and faculty; every day's planet and date number) —
  shown with or without AI. With the AI layer on, a cached AI forecast for
  the period sits beneath it, told the period's own numerology cycles.
- **Journal** — dated notes with mood and free-form tags, each pinned to a
  sky snapshot captured at save time ("what was hitting your chart"),
  filterable by transiting planet or aspect — plus an **Insights** view that
  correlates your entries against a long-run baseline with honest minimum
  sample sizes.
- **Life events** — the milestones you choose to record (marriage, children,
  career, moves, losses…), each dated to the precision you actually
  remember: a day, a month, or just a year. Each one expands to **the sky it
  happened under**: the transits to your natal chart that day, and who was
  in charge — the profection house and its lord, the firdaria period,
  zodiacal releasing from Fortune and Spirit with its peaks and loosings of
  the bond, and the progressed Sun. An event dated only to the year hides
  the Moon, Sun, Mercury, Venus and Mars and says why: they move too far in
  a year for their positions to mean anything. Each also carries its
  numerology timing: the personal year, and the pinnacle when the date is
  precise enough to know it. A day-dated event also shows its Hebrew date
  and its next Hebrew anniversary — a yahrzeit, by the mourning rules, for a
  loss — and the next ten years of them export as a calendar. Above the list, a **life arc** lays your events
  against those periods — and the pinnacles and personal years — on one
  timeline. All of it
  feeds the **Life Story** reading, which now gets each event's timing
  rather than guessing it from the calendar.
- **Birth time** (`/profile/birth-time?id=…`, linked from Details and the
  life arc) — what the birth time decides across a window (where the
  Ascendant, MC and Moon change sign), and, with three or more dated life
  events, every candidate time scored against them by solar-arc directions,
  progressed angles and slow transits to the angles, with a clear /
  suggestive / inconclusive verdict and every contact shown. It never edits
  the profile.
- **Relocation** (`/profile/relocation?id=…`, linked from Details) — an
  astrocartography map of where on Earth each planet was rising, setting,
  culminating or anti-culminating at your birth, and the chart recast for
  any place you pick on the map or by city: the lines within 700 km, the new
  Ascendant and MC, the planets on an angle there, and which planets change
  house.
- **Details** — birth data, engine metadata, version history, house-system
  selector, profile tags, "this is me", reading coverage (which
  interpretation keys this chart wants but the library hasn't authored),
  JSON export, the printable report, and delete.

There is also a per-profile **chat** ("ask about your chart") when the AI
layer is enabled — ephemeral, rate-limited, never stored.

### Synastry

Pick any two profiles (home page or `/synastry`): a bi-wheel with cross
aspects at natal orbs, per-pair interpretation prose, mutual house-overlay
tables, angle and Vertex contacts, a midpoint **composite** chart and a
**Davison** (a real chart for the midpoint in time and space), and a cached
AI relationship reading. The page prints cleanly — use the print button to
save it as a PDF.

A pair can be **saved as a relationship** (partner, family, friend,
colleague) with a label and a note, which the synastry landing page lists and
filters. With three or more charts, `/synastry/group` is a grid of every
pair, ranked by how many contacts they make — deliberately a contact count,
not a compatibility score.

### The Sky Calendar and day almanac

`/calendar` is a client-computed (offline-capable) month grid of the sky
itself: the Moon's sign and phase each day, full void-of-course windows,
sign ingresses, and eclipses — and the **Jewish calendar**: each day's
Hebrew date, holidays, Rosh Chodesh, fasts, the parasha and special
Shabbatot, with candle-lighting and havdalah for the home location. A second view is the **electional day picker**:
pick an intent (start a venture, sign, launch, travel, …) and every
planetary-hour window of the day is scored against transparent classical
rules — each window lists exactly which factors moved it. Any day deep-links
to `/calendar/[date]`, a full almanac page (mundane aspects, ingresses,
stations, the Jewish calendar, planetary hours, electional windows). Months, days, and electional
windows all export as `.ics` files with stable UIDs, so re-imports update
instead of duplicating — and the Jewish calendar exports on its own, holidays
as all-day events.

### Sky now (chart of the moment)

`/chart` — **Sky now** in the header — casts a chart for any date, time and place with no profile behind
it — an event, a question, the sky right now — computed in the browser.
It lists the horary tradition's considerations before judgment (an early
or late Ascendant, a void-of-course Moon, Saturn in the 1st or 7th, the
Moon in the via combusta) as cautions, keeps the moment in the URL, and can
hand it to the onboarding wizard as a new profile. The almanac, journal
entries, day-dated life events and the ephemeris link into it for their
day, and it links back to each saved chart's Transits, Cycles and Journal.

### Ephemeris

`/ephemeris` is a monthly table of 0h UT positions for the ten planets and
the true North Node, with ingresses and stations marked on their days —
computed in the browser like the Sky Calendar, so it works offline — and
downloadable as CSV for cross-checking against a published ephemeris.

### Settings

`/settings` consolidates the per-browser preferences: **theme** (dark /
light / auto, no flash on reload), **aspect orbs** (luminary / planet /
minor-aspect orbs plus the minor-aspect opt-in), **home location** (powers
planetary hours, the electional picker and candle-lighting times — birth
cities are never assumed), the **holiday schedule** (Israel or the
Diaspora, or auto from the home location),
and **chart display** (points on/off, true vs. mean nodes, minor overlay,
wheel vs. table default, and the house system new profiles start with).
Eight house systems are supported — Placidus, Whole Sign, Equal, Porphyry,
Koch, Regiomontanus, Campanus, Alcabitius — with an automatic Whole Sign
fallback where a quadrant system degenerates at extreme latitude.

**Zodiac** chooses how a profile's chart is read: the tropical zodiac, or a
sidereal one (Lahiri, Fagan–Bradley or Krishnamurti ayanamsa). It is a way
of reading, not a recalculation — stored charts stay tropical — and it
applies to the Chart tab, the Big Three, the Reading and the AI natal
reading, adding a nakshatra table and nakshatra texts; transits, cycles,
forecasts and the calendar stay tropical and say so while it is on.
**AI usage** shows what the AI features have spent, by month, feature and
model, with an estimated cost from a price table you can correct.

Three more sections live there. **Your data** exports every profile in one
bundle — all chart versions, readings, journal notes with their mood, tags
and pinned sky, life events, and the saved relationships between profiles —
optionally with this browser's settings — plus the paid AI text: cached
forecasts, synastry readings, and discarded readings waiting in the Trash.
It also imports a single export or a bundle (offering to skip profiles that
are already here), and moves settings alone between devices. **Trash** holds every deleted profile,
deleted journal note, deleted life event, and discarded AI reading until you
restore it or delete it for good — the Undo toast that appears after a
delete is the same restore, offered for thirty seconds.
**Notifications** are opt-in and entirely local: no push server is involved,
no account exists to push to. When enabled, the app scans the next 26 hours
for exact transits to the charts you pick and raises a local notification;
where the browser supports periodic background sync, it can fire while the
app is closed.

### Keyboard

`Ctrl`/`Cmd` + `K` opens a command palette over pages, profile tabs and
saved charts — on a profile, its own pages too (relocation, birth time,
the two print reports, edit), plus the group synastry grid. `?` shows the full shortcut list, `/` jumps to the search
box, `g` followed by a letter goes to a section (`h` home, `y` synastry,
`j` journal, `c` calendar, `e` ephemeris, `m` chart of the moment, `n` new
profile, `s` settings),
digits `1`–`9` switch profile tabs, and `[` / `]` page any month view
backwards and forwards.

### Your chart

One profile can be marked as *mine* from its Details tab. It leads the Today
strip (other charts fold into a collapsed group), sits first in the profile
list, and is preselected in the synastry picker and the electional day
picker.

### Aspect & orb settings

Transits, progressed aspects, and the Today strip honor the per-browser orb
configuration, editable inline on the Transits and Cycles tabs as well as on
`/settings`. Stored forecasts deliberately keep the engine defaults so
cached prose stays consistent. Natal snapshots always use the standard orbs.

### Snapshots, versions, and edits

Chart data is **write-once**. Editing birth data (or switching house system)
creates a new snapshot version; old versions stay readable forever via the
version history on the Details tab (`?version=N`), each annotated with what
changed ("House system: Placidus → Whole Sign"). Renaming a profile or its
city label is presentational and does not recompute anything. Everything
time-based (transits, cycles, synastry, Today, forecasts) is recomputed from
the stored snapshots on every read and never persisted — only generated AI
prose is cached.

- **Export** — Details tab → Export downloads the full profile as JSON: every
  snapshot version, every reading.
- **Import** — the home page can restore a profile from such an export.
- **Print / PDF** — Details tab → Printable report renders the chart,
  placements, reading, and numerology as one page in an ink-friendly palette;
  your browser's "Save as PDF" is the export engine.
- **Delete** — Details tab (or the profile list) → inline-confirmed delete
  into the **Trash**; the profile and all snapshots/readings/notes come back
  on Undo or from Settings → Trash. "Delete forever" there is the database
  level hard delete.

### AI synthesis (optional)

The simplest way to turn it on is **Settings → AI interpretations**: pick
OpenAI or Anthropic, choose a model, paste your API key and press Test — or
point it at any OpenAI-compatible server or a local Ollama by address (PC
app only). The
key is stored with the app's own data, is never included in exports, and —
in the Android app, where there is no server — is sent straight from the
phone to the provider you chose. Settings made there take precedence over
the environment.

The environment route still works for the PC app: `.env.example` ships
preconfigured for OpenAI (`READING_LLM=api`, `gpt-4o-mini`) — paste your API
key into `READING_LLM_API_KEY` to enable it; without a key the feature stays
off. `READING_LLM` can also be `ollama` (local) or `anthropic`; any
OpenAI-compatible endpoint works via `READING_LLM_BASE_URL`. When enabled it powers: the natal reading synthesis
(once per snapshot, stored permanently, enforced by a database constraint),
the Mazal synthesis, day/week/month forecasts, the synastry reading, and the
chart chat, and the Life Story reading. LLM failures never degrade the rest
of the app.

**What is sent.** Every *personal* prompt — natal reading, Mazal reading,
Life Story, both forecast modes, and the chart chat — carries your raw birth
date, time and place, your complete chart and numerology derivations, and any
life events you have recorded. That is a deliberate choice: the model is
meant to be grounded in the whole person, not an anonymized chart. It is also
near-identifying personal data, and the shipped default points at OpenAI — so
if you would rather it never leave the machine, set `READING_LLM=ollama` and
run a local model, or leave the API key blank and the feature off entirely.
The app shows this once, in-app, before your first generation.

Synastry prompts are the one exception: they carry no birth details for
either person, and a test asserts it. The authoritative statement of this
policy lives in the header of `lib/promptData.ts`, and `lib/llm.test.ts`
checks it per prompt builder.

### Installing as a PWA / offline use

Run the production server (`npm run build && npm start`), open it in Chrome or
Edge, and install via the icon in the address bar (Android: "Add to Home
screen"). Once installed:

- Every profile page you have **visited** reloads offline, including old
  `?version=N` history views (the page and the data it was last shown
  with are both cached).
- The Today dashboard computes fully offline.
- Never-visited pages show a branded offline notice instead of a browser
  error.
- Live computations (transits, cycles, synastry) and mutations need the
  server and fail with a clean notice offline.

The service worker registers only in production builds; `next dev` actively
unregisters it so it can never interfere with development. To test the PWA in
dev over HTTPS (e.g. for iOS), set `NEXT_PUBLIC_SW_DEV=1` and run
`next dev --experimental-https`.

## Authoring interpretation content

Interpretation entries are Markdown files under `content/en/` and
`content/he/`, keyed by their path (e.g. `planet_in_sign/sun-aries.md` →
`planet_in_sign/sun/aries`). See `content/README.md` for the format; the lint
suite in `lib/content.lint.test.ts` enforces coverage and format. Bump
`CONTENT_VERSION` in `lib/versions.ts` when the library changes meaningfully —
snapshots record the version they were rendered against and the UI notes when
content has moved on since.

## Project layout

```
app/                  Next.js App Router pages + API routes (incl. app/sw.js/route.ts,
                      the service worker route, and /profile/print)
components/           React components (wizard, chart wheel, panels, Today dashboard)
content/en/           English interpretation library (1676 Markdown entries)
content/he/           Hebrew interpretation library (62 Markdown entries)
lib/                  App services: snapshots, timezone, content, forecasts, LLM, PWA
packages/astro-core/  Framework-free chart engine (ephemeris, houses, aspects,
                      eclipses, patterns, fortune, profections)
packages/hebrew-core/ Framework-free Hebrew engine (calendar, mazalot, planetary hours)
packages/numero-core/ Framework-free numerology engine (Pythagorean, gematria)
prisma/               Schema + migrations (write-once snapshot model)
scripts/              One-time maintenance: GeoNames import, icon generation
```

Deeper docs: `ARCHITECTURE.md` (technical design), `AstralSync_PRD_v2.md`
(product spec), `TODO.md` (build log and roadmap).
