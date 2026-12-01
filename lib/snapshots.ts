import {
  buildChart,
  type ChartSnapshot,
  type HouseSystem,
  type Placement,
} from "@astralsync/astro-core";
import { buildMazalChart, type MazalChart } from "@astralsync/hebrew-core";
import {
  lifePath,
  expression,
  soulUrge,
  gematriaExpression,
  hebrewDateGematria,
  type HebrewDateGematriaResult,
  type LifePathResult,
  type NameNumberResult,
  type NumerologySystem,
} from "@astralsync/numero-core";
import {
  Prisma,
  type AstroSnapshot,
  type Forecast,
  type GeoCity,
  type HebrewSnapshot,
  type JournalEntry,
  type LifeEvent,
  type NumeroSnapshot,
  type Profile,
  type Reading,
  type ReadingGenerator,
} from "@prisma/client";
import { prisma } from "@/lib/db";
import { loadUiLanguage, loadZodiacSettings } from "./appSettings";
import { zodiacKey } from "./zodiac";
import { describeSnapshotChange, type SnapshotNoteInput } from "./snapshotNote";
import { softDeleteProfile } from "./trash";
import { resolveBirthMoment, timezoneFor, type TzWarning } from "@/lib/tz";
import { toProfileBirthData, type ProfileInput } from "./validation";
import { CONTENT_VERSION } from "./versions";

/**
 * Compute-once service (PRD §4.4): a chart is calculated exactly once, at
 * profile creation or edit, and read from its snapshot forever after. The
 * functions in this file are pure — they take validated birth data and
 * return chart results and Prisma-ready snapshot rows. DB orchestration
 * lives below in the profile CRUD functions.
 */

/** Validated, computation-relevant profile fields (pre-persistence shape). */
export interface ProfileBirthData {
  /** Latin/transliterated name — Pythagorean numerology. */
  fullBirthName: string | null;
  /** Hebrew name — gematria destiny + mispar-katan Mazal reading. */
  hebrewBirthName: string | null;
  birthDate: { year: number; month: number; day: number };
  /** Null ⇔ timeCertainty is "unknown". */
  birthTime: { hour: number; minute: number } | null;
  timeCertainty: "exact" | "approx" | "unknown";
  birthLat: number;
  birthLng: number;
  tzIana: string;
  /** Set only when the user manually overrode the resolved UTC offset. */
  overrideOffsetMinutes: number | null;
}

export interface ChartMoment {
  utc: Date;
  offsetMinutes: number;
  warnings: TzWarning[];
}

/**
 * Birth data → UTC instant. Unknown time uses local noon (the solar-chart
 * convention, see astro-core `ChartInput`). A manual offset override is
 * applied verbatim instead of consulting the IANA database — that is the
 * PRD §3.1 escape hatch for pre-1970 offsets the database gets wrong.
 */
export function resolveChartMoment(d: ProfileBirthData): ChartMoment {
  const wall = {
    ...d.birthDate,
    hour: d.birthTime?.hour ?? 12,
    minute: d.birthTime?.minute ?? 0,
  };
  if (d.overrideOffsetMinutes !== null) {
    const wallAsUtc = Date.UTC(
      wall.year,
      wall.month - 1,
      wall.day,
      wall.hour,
      wall.minute,
    );
    const warnings: TzWarning[] =
      wall.year < 1970 ? ["pre_1970_offset_uncertain"] : [];
    return {
      utc: new Date(wallAsUtc - d.overrideOffsetMinutes * 60_000),
      offsetMinutes: d.overrideOffsetMinutes,
      warnings,
    };
  }
  return resolveBirthMoment(d.tzIana, wall);
}

export interface AstroResult {
  chart: ChartSnapshot;
  offsetMinutes: number;
  tzWarnings: TzWarning[];
}

/** Birth data + house system → full astro-core chart snapshot. */
export function computeAstro(
  d: ProfileBirthData,
  houseSystem: HouseSystem,
): AstroResult {
  const moment = resolveChartMoment(d);
  const chart = buildChart({
    utc: moment.utc,
    latitude: d.birthLat,
    longitude: d.birthLng,
    houseSystem,
    timeCertainty: d.timeCertainty,
  });
  return {
    chart,
    offsetMinutes: moment.offsetMinutes,
    tzWarnings: moment.warnings,
  };
}

export interface NumeroResult {
  /** Primary system: "gematria" only when exclusively a Hebrew name exists —
   *  preserves the meaning of legacy snapshot rows bit-for-bit. */
  system: NumerologySystem;
  lifePath: LifePathResult;
  /** The primary system's destiny. */
  destiny: NameNumberResult | null;
  /** Pythagorean only — not offered for unvocalized Hebrew. */
  soulUrge: NameNumberResult | null;
  /** Hechrachi gematria of hebrewBirthName; null without a Hebrew name.
   *  Equals `destiny` for Hebrew-only profiles. */
  hebrewDestiny: NameNumberResult | null;
}

/**
 * Birth data → numerology results. The two name fields are independent:
 * the Latin name feeds Pythagorean destiny + Soul Urge, the Hebrew name
 * feeds gematria — a profile may have both, either, or neither (PRD §4.6).
 */
export function computeNumero(d: ProfileBirthData): NumeroResult {
  const lp = lifePath(d.birthDate);
  const latin = d.fullBirthName?.trim();
  const hebrew = d.hebrewBirthName?.trim();
  const hebrewDestiny = hebrew ? gematriaExpression(hebrew) : null;
  if (latin) {
    return {
      system: "pythagorean",
      lifePath: lp,
      destiny: expression(latin),
      soulUrge: soulUrge(latin),
      hebrewDestiny,
    };
  }
  if (hebrewDestiny) {
    return {
      system: "gematria",
      lifePath: lp,
      destiny: hebrewDestiny,
      soulUrge: null,
      hebrewDestiny,
    };
  }
  return {
    system: "pythagorean",
    lifePath: lp,
    destiny: null,
    soulUrge: null,
    hebrewDestiny: null,
  };
}

export interface HebrewResult {
  mazal: MazalChart;
  dateGematria: HebrewDateGematriaResult;
  /** Mispar katan name reading; null unless the profile has a Hebrew name. */
  katanName: NameNumberResult | null;
}

/**
 * Birth data → Hebrew (Mazal) results. Reuses the chart moment resolution,
 * so the sunset comparison sees the same UTC instant as the astro chart
 * (including the local-noon convention and the manual offset override).
 * Date gematria is keyed to the effective (sunset-adjusted) Hebrew date.
 */
export function computeHebrew(d: ProfileBirthData): HebrewResult {
  const moment = resolveChartMoment(d);
  const mazal = buildMazalChart({
    civilDate: d.birthDate,
    utc: moment.utc,
    latitude: d.birthLat,
    longitude: d.birthLng,
    tzId: d.tzIana,
    timeCertainty: d.timeCertainty,
  });
  const dateGematria = hebrewDateGematria({
    day: mazal.hebrewDate.effective.day,
    year: mazal.hebrewDate.effective.year,
  });
  const name = d.hebrewBirthName?.trim();
  const katanName = name ? gematriaExpression(name, "katan") : null;
  return { mazal, dateGematria, katanName };
}

export interface SnapshotRows {
  astroRow: Prisma.AstroSnapshotUncheckedCreateInput;
  numeroRow: Prisma.NumeroSnapshotUncheckedCreateInput;
  hebrewRow: Prisma.HebrewSnapshotUncheckedCreateInput;
}

/**
 * Map computed results to write-once snapshot rows for `version`.
 * `placementsJson` is the complete chart record minus aspects (which get
 * their own column) plus the tz warnings from moment resolution — the UI
 * must be able to render exclusively from these two JSON columns.
 */
function buildHebrewRow(
  profileId: number,
  version: number,
  hebrew: HebrewResult,
): Prisma.HebrewSnapshotUncheckedCreateInput {
  const effective = hebrew.mazal.hebrewDate.effective;
  return {
    profileId,
    version,
    hebrewDate: `${effective.day} ${effective.monthName} ${effective.year}`,
    monthKey: effective.monthKey,
    dayPlanet: hebrew.mazal.dayPlanet.planet,
    hourPlanet: hebrew.mazal.planetaryHour?.planet ?? null,
    dateGematriaInt: hebrew.dateGematria.value,
    mazalJson: hebrew.mazal as unknown as Prisma.InputJsonValue,
    gematriaJson: {
      dateGematria: hebrew.dateGematria,
      katanName: hebrew.katanName,
    } as unknown as Prisma.InputJsonValue,
    engine: hebrew.mazal.engine.name,
    engineVersion: hebrew.mazal.engine.version,
    contentVersion: CONTENT_VERSION,
  };
}

export function buildSnapshotRows(
  profileId: number,
  version: number,
  astro: AstroResult,
  numero: NumeroResult,
  hebrew: HebrewResult,
  requestedHouseSystem: HouseSystem,
): SnapshotRows {
  const { aspects, ...chartSansAspects } = astro.chart;
  return {
    hebrewRow: buildHebrewRow(profileId, version, hebrew),
    astroRow: {
      profileId,
      version,
      // The system the user asked for; the system actually used after a
      // Placidus high-latitude fallback is placementsJson.houses.system.
      houseSystem: requestedHouseSystem,
      isSolarChart: astro.chart.isSolarChart,
      sunSign: astro.chart.bigThree.sun,
      moonSign: astro.chart.bigThree.moon,
      ascendant: astro.chart.bigThree.ascendant,
      placementsJson: {
        ...chartSansAspects,
        tzWarnings: astro.tzWarnings,
      } as unknown as Prisma.InputJsonValue,
      aspectsJson: aspects as unknown as Prisma.InputJsonValue,
      engine: astro.chart.engine.name,
      engineVersion: astro.chart.engine.version,
      contentVersion: CONTENT_VERSION,
    },
    numeroRow: {
      profileId,
      version,
      system: numero.system,
      lifePathInt: numero.lifePath.value,
      destinyInt: numero.destiny?.value ?? null,
      soulUrgeInt: numero.soulUrge?.value ?? null,
      isMasterLp: numero.lifePath.isMaster,
      derivationJson: {
        lifePath: numero.lifePath,
        destiny: numero.destiny,
        soulUrge: numero.soulUrge,
        hebrewDestiny: numero.hebrewDestiny,
      } as unknown as Prisma.InputJsonValue,
    },
  };
}

// ---------------------------------------------------------------------------
// DB orchestration (profile CRUD). Compute happens before any transaction
// opens; transactions only read the latest version and write rows.
// ---------------------------------------------------------------------------

export class UnknownCityError extends Error {
  constructor(geonameId: number) {
    super(`birthCityGeonameId ${geonameId} does not exist`);
  }
}

function dateOnly(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function resolvedTz(input: ProfileInput): string {
  return input.tzIana ?? timezoneFor(input.birthLat, input.birthLng);
}

function profileColumns(input: ProfileInput, tz: string, offsetMinutes: number) {
  const [y, m, d] = input.birthDate.split("-").map(Number);
  return {
    displayName: input.displayName,
    fullBirthName: input.fullBirthName ?? null,
    hebrewBirthName: input.hebrewBirthName ?? null,
    // @db.Date column: construct at UTC midnight to avoid local-tz off-by-one.
    birthDate: new Date(Date.UTC(y, m - 1, d)),
    birthTime: input.birthTime ?? null,
    timeCertainty: input.timeCertainty,
    birthCityGeonameId: input.birthCityGeonameId ?? null,
    birthLat: input.birthLat,
    birthLng: input.birthLng,
    tzIana: tz,
    utcOffsetMinutes: offsetMinutes,
    offsetOverridden: input.offsetOverridden,
  };
}

/**
 * Does this edit change anything the chart or numerology depends on?
 * Presentational fields (displayName, city label) don't count — the
 * compute-once rule means they must not trigger a recompute.
 */
export function computationChanged(
  existing: Profile,
  latestAstro: AstroSnapshot | null,
  input: ProfileInput,
  tz: string,
): boolean {
  if (!latestAstro) return true;
  const overrideBefore = existing.offsetOverridden
    ? existing.utcOffsetMinutes
    : null;
  const overrideAfter = input.offsetOverridden
    ? (input.utcOffsetMinutes as number)
    : null;
  return (
    dateOnly(existing.birthDate) !== input.birthDate ||
    (existing.birthTime ?? null) !== (input.birthTime ?? null) ||
    existing.timeCertainty !== input.timeCertainty ||
    existing.birthLat !== input.birthLat ||
    existing.birthLng !== input.birthLng ||
    existing.tzIana !== tz ||
    overrideBefore !== overrideAfter ||
    (existing.fullBirthName ?? null) !== (input.fullBirthName ?? null) ||
    (existing.hebrewBirthName ?? null) !== (input.hebrewBirthName ?? null) ||
    latestAstro.houseSystem !== input.houseSystem
  );
}

/** The stored side of the version note (see lib/snapshotNote.ts). */
function noteInputFromRow(
  p: Profile & { birthCity?: GeoCity | null },
  houseSystem: HouseSystem,
): SnapshotNoteInput {
  return {
    birthDate: dateOnly(p.birthDate),
    birthTime: p.birthTime,
    timeCertainty: p.timeCertainty,
    birthLat: p.birthLat,
    birthLng: p.birthLng,
    placeLabel: p.birthCity ? cityLabel(p.birthCity) : null,
    tzIana: p.tzIana,
    overrideOffsetMinutes: p.offsetOverridden ? p.utcOffsetMinutes : null,
    fullBirthName: p.fullBirthName,
    hebrewBirthName: p.hebrewBirthName,
    houseSystem,
  };
}

/** The submitted side of the version note. */
function noteInputFromInput(
  input: ProfileInput,
  tz: string,
  city: GeoCity | null,
): SnapshotNoteInput {
  return {
    birthDate: input.birthDate,
    birthTime: input.birthTime ?? null,
    timeCertainty: input.timeCertainty,
    birthLat: input.birthLat,
    birthLng: input.birthLng,
    placeLabel: city ? cityLabel(city) : null,
    tzIana: tz,
    overrideOffsetMinutes: input.offsetOverridden
      ? (input.utcOffsetMinutes as number)
      : null,
    fullBirthName: input.fullBirthName ?? null,
    hebrewBirthName: input.hebrewBirthName ?? null,
    houseSystem: input.houseSystem,
  };
}

function cityLabel(c: GeoCity): string {
  return [c.name, c.admin1, c.countryCode].filter(Boolean).join(", ");
}

export interface ProfileView {
  profile: ReturnType<typeof serializeProfile>;
  astro: ReturnType<typeof serializeAstro>;
  numero: ReturnType<typeof serializeNumero>;
  /** Null for versions computed before the Hebrew feature (Phase 2b): only
   *  the latest version is lazily backfilled, history stays as-is. */
  hebrew: ReturnType<typeof serializeHebrew> | null;
}

function serializeProfile(p: Profile & { birthCity: GeoCity | null }) {
  return {
    id: p.id,
    displayName: p.displayName,
    fullBirthName: p.fullBirthName,
    hebrewBirthName: p.hebrewBirthName,
    birthDate: dateOnly(p.birthDate),
    birthTime: p.birthTime,
    timeCertainty: p.timeCertainty,
    birthCity: p.birthCity
      ? {
          geonameId: p.birthCity.geonameId,
          name: p.birthCity.name,
          countryCode: p.birthCity.countryCode,
          admin1: p.birthCity.admin1,
        }
      : null,
    birthLat: p.birthLat,
    birthLng: p.birthLng,
    tzIana: p.tzIana,
    utcOffsetMinutes: p.utcOffsetMinutes,
    offsetOverridden: p.offsetOverridden,
    isPrimary: p.isPrimary,
    tags: (p.tagsJson as unknown as string[] | null) ?? [],
    createdAt: p.createdAt,
  };
}

/**
 * Every stored generator a profile view surfaces — serializeAstro reads
 * `llm` and `life_story`, serializeHebrew reads `hebrew_llm`. getProfileView
 * filters its include to exactly this list, so a generator missing here is
 * never loaded: `life_story` once was, and the panel re-offered Generate
 * for a reading that existed, paid for a fresh one, then lost it to the
 * unique slot as `already_generated`.
 */
/** The zodiac every stored text is in unless it says otherwise. */
const TROPICAL = "tropical";

const VIEW_READING_GENERATORS: ReadingGenerator[] = [
  "llm",
  "hebrew_llm",
  "life_story",
];

/** A stored reading as the view serves it. */
function serializeReading(r: Reading) {
  return {
    bodyMd: r.bodyMd,
    modelName: r.modelName,
    contentVersion: r.contentVersion,
    createdAt: r.createdAt,
    /** Language the text was written in ("en" | "he"). */
    lang: r.lang,
  };
}

function serializeAstro(
  s: AstroSnapshot & { readings?: Reading[] },
  zodiac: string = TROPICAL,
) {
  // The natal reading is filed by zodiac; the others are always tropical.
  const llm =
    s.readings?.find((r) => r.generator === "llm" && r.zodiac === zodiac) ?? null;
  const story =
    s.readings?.find((r) => r.generator === "life_story") ?? null;
  return {
    snapshotId: s.id,
    version: s.version,
    houseSystem: s.houseSystem,
    isSolarChart: s.isSolarChart,
    sunSign: s.sunSign,
    moonSign: s.moonSign,
    ascendant: s.ascendant,
    chart: s.placementsJson,
    aspects: s.aspectsJson,
    engine: s.engine,
    engineVersion: s.engineVersion,
    contentVersion: s.contentVersion,
    note: s.note,
    createdAt: s.createdAt,
    /** Stored LLM synthesis for this snapshot, if one was ever generated. */
    llmReading: llm ? serializeReading(llm) : null,
    /** Stored Life Story reading (life events + full birth data), if any —
     *  discardable and regenerable, unlike the write-once llmReading. */
    lifeStoryReading: story ? serializeReading(story) : null,
  };
}

function serializeHebrew(s: HebrewSnapshot, readings?: Reading[]) {
  // The hebrew_llm reading physically lives on the astro snapshot row (they
  // share profileId+version); the caller passes the astro's included readings.
  const llm = readings?.find((r) => r.generator === "hebrew_llm") ?? null;
  return {
    snapshotId: s.id,
    version: s.version,
    hebrewDate: s.hebrewDate,
    monthKey: s.monthKey,
    dayPlanet: s.dayPlanet,
    hourPlanet: s.hourPlanet,
    dateGematria: s.dateGematriaInt,
    mazal: s.mazalJson,
    gematria: s.gematriaJson,
    engine: s.engine,
    engineVersion: s.engineVersion,
    contentVersion: s.contentVersion,
    createdAt: s.createdAt,
    /** Stored Hebrew LLM synthesis for this snapshot version, if any. */
    llmReading: llm ? serializeReading(llm) : null,
  };
}

function serializeNumero(s: NumeroSnapshot) {
  return {
    snapshotId: s.id,
    version: s.version,
    system: s.system,
    lifePath: s.lifePathInt,
    destiny: s.destinyInt,
    soulUrge: s.soulUrgeInt,
    isMasterLifePath: s.isMasterLp,
    derivation: s.derivationJson,
    createdAt: s.createdAt,
  };
}

async function assertCityExists(geonameId: number | null | undefined) {
  if (geonameId == null) return;
  const city = await prisma.geoCity.findUnique({ where: { geonameId } });
  if (!city) throw new UnknownCityError(geonameId);
}

export async function createProfile(input: ProfileInput): Promise<ProfileView> {
  await assertCityExists(input.birthCityGeonameId);
  const tz = resolvedTz(input);
  const d = toProfileBirthData(input, tz);
  const astro = computeAstro(d, input.houseSystem);
  const numero = computeNumero(d);
  const hebrew = computeHebrew(d);

  const id = await prisma.$transaction(async (tx) => {
    // The first chart is almost always the user's own: mark it primary so
    // the Today strip and notifications personalize from the start, rather
    // than waiting on a Details-tab button nobody knows to press.
    const isFirst = (await tx.profile.count()) === 0;
    const profile = await tx.profile.create({
      data: {
        ...profileColumns(input, tz, astro.offsetMinutes),
        ...(isFirst ? { isPrimary: true } : {}),
      },
    });
    const { astroRow, numeroRow, hebrewRow } = buildSnapshotRows(
      profile.id,
      1,
      astro,
      numero,
      hebrew,
      input.houseSystem,
    );
    await tx.astroSnapshot.create({ data: astroRow });
    await tx.numeroSnapshot.create({ data: numeroRow });
    await tx.hebrewSnapshot.create({ data: hebrewRow });
    return profile.id;
  });
  return (await getProfileView(id)) as ProfileView;
}

export async function editProfile(
  id: number,
  input: ProfileInput,
): Promise<ProfileView | null> {
  const existing = await prisma.profile.findUnique({
    where: { id },
    include: { birthCity: true },
  });
  if (!existing) return null;
  await assertCityExists(input.birthCityGeonameId);
  const tz = resolvedTz(input);
  const latestAstro = await prisma.astroSnapshot.findFirst({
    where: { profileId: id },
    orderBy: { version: "desc" },
  });

  if (!computationChanged(existing, latestAstro, input, tz)) {
    // Presentational-only edit: no recompute, no new snapshot version.
    await prisma.profile.update({
      where: { id },
      data: {
        displayName: input.displayName,
        birthCityGeonameId: input.birthCityGeonameId ?? null,
      },
    });
    return getProfileView(id);
  }

  const d = toProfileBirthData(input, tz);
  const astro = computeAstro(d, input.houseSystem);
  const numero = computeNumero(d);
  const hebrew = computeHebrew(d);
  // The version note compares the stored state with the edit; a missing
  // previous snapshot (legacy rows) gets no note rather than a bogus diff.
  const newCity =
    input.birthCityGeonameId == null
      ? null
      : await prisma.geoCity.findUnique({
          where: { geonameId: input.birthCityGeonameId },
        });
  const note = latestAstro
    ? describeSnapshotChange(
        noteInputFromRow(existing, latestAstro.houseSystem),
        noteInputFromInput(input, tz, newCity),
      )
    : null;

  await prisma.$transaction(async (tx) => {
    const latest = await tx.astroSnapshot.findFirst({
      where: { profileId: id },
      orderBy: { version: "desc" },
      select: { version: true },
    });
    const version = (latest?.version ?? 0) + 1;
    await tx.profile.update({
      where: { id },
      data: profileColumns(input, tz, astro.offsetMinutes),
    });
    const { astroRow, numeroRow, hebrewRow } = buildSnapshotRows(
      id,
      version,
      astro,
      numero,
      hebrew,
      input.houseSystem,
    );
    await tx.astroSnapshot.create({ data: { ...astroRow, note } });
    await tx.numeroSnapshot.create({ data: numeroRow });
    await tx.hebrewSnapshot.create({ data: hebrewRow });
  });
  return getProfileView(id);
}

/**
 * Read a profile with one snapshot pair — latest by default, or `version`.
 * Stored AI readings are those in the installation's language (Settings),
 * so switching to Hebrew offers "Generate" rather than serving English.
 */
export async function getProfileView(
  id: number,
  version?: number,
): Promise<ProfileView | null> {
  const profile = await prisma.profile.findUnique({
    where: { id },
    include: { birthCity: true },
  });
  if (!profile) return null;

  const lang = await loadUiLanguage();
  // The natal reading served is the one written for the zodiac charts are
  // shown in; a sidereal installation that has not generated one is offered
  // "Generate", exactly like a language it has no text in.
  const zodiac = zodiacKey(await loadZodiacSettings());
  const withReadings = {
    readings: {
      where: {
        generator: { in: VIEW_READING_GENERATORS },
        lang,
        zodiac: { in: [...new Set([TROPICAL, zodiac])] },
      },
    },
  };
  const astro =
    version != null
      ? await prisma.astroSnapshot.findUnique({
          where: { profileId_version: { profileId: id, version } },
          include: withReadings,
        })
      : await prisma.astroSnapshot.findFirst({
          where: { profileId: id },
          orderBy: { version: "desc" },
          include: withReadings,
        });
  const numero =
    version != null
      ? await prisma.numeroSnapshot.findUnique({
          where: { profileId_version: { profileId: id, version } },
        })
      : await prisma.numeroSnapshot.findFirst({
          where: { profileId: id },
          orderBy: { version: "desc" },
        });
  if (!astro || !numero) return null;

  // Keyed to the astro version actually being viewed; null for versions that
  // predate the Hebrew feature and were never backfilled.
  const hebrew = await prisma.hebrewSnapshot.findUnique({
    where: { profileId_version: { profileId: id, version: astro.version } },
  });

  return {
    profile: serializeProfile(profile),
    astro: serializeAstro(astro, zodiac),
    numero: serializeNumero(numero),
    hebrew: hebrew ? serializeHebrew(hebrew, astro.readings) : null,
  };
}

/** Stored profile row → the pure computation shape (for lazy backfill). */
export function profileRowToBirthData(p: Profile): ProfileBirthData {
  const [year, month, day] = dateOnly(p.birthDate).split("-").map(Number);
  return {
    fullBirthName: p.fullBirthName,
    hebrewBirthName: p.hebrewBirthName,
    birthDate: { year, month, day },
    birthTime: p.birthTime
      ? {
          hour: Number(p.birthTime.slice(0, 2)),
          minute: Number(p.birthTime.slice(3, 5)),
        }
      : null,
    timeCertainty: p.timeCertainty,
    birthLat: p.birthLat,
    birthLng: p.birthLng,
    tzIana: p.tzIana,
    overrideOffsetMinutes: p.offsetOverridden ? p.utcOffsetMinutes : null,
  };
}

/**
 * Lazy backfill for pre-feature profiles: create-on-view, latest version
 * only. This is a write-once create — never an update — so the guard in
 * lib/db.ts is untouched; historical versions never get a Hebrew row and
 * render a "not computed for this version" notice instead. `getProfileView`
 * stays a pure read: callers invoke this explicitly before viewing.
 */
export async function ensureHebrewSnapshot(profileId: number): Promise<void> {
  const latestAstro = await prisma.astroSnapshot.findFirst({
    where: { profileId },
    orderBy: { version: "desc" },
    select: { version: true },
  });
  if (!latestAstro) return;
  const existing = await prisma.hebrewSnapshot.findUnique({
    where: {
      profileId_version: { profileId, version: latestAstro.version },
    },
    select: { id: true },
  });
  if (existing) return;
  const profile = await prisma.profile.findUnique({ where: { id: profileId } });
  if (!profile) return;

  const hebrew = computeHebrew(profileRowToBirthData(profile));
  try {
    await prisma.hebrewSnapshot.create({
      data: buildHebrewRow(profileId, latestAstro.version, hebrew),
    });
  } catch (e) {
    // A concurrent view won the race — the unique constraint makes the
    // create idempotent, which is exactly what we want.
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === "P2002"
    ) {
      return;
    }
    throw e;
  }
}

/** Display name only, for page metadata — cheaper than a full view. */
export async function getProfileName(id: number): Promise<string | null> {
  const profile = await prisma.profile.findUnique({
    where: { id },
    select: { displayName: true },
  });
  return profile?.displayName ?? null;
}

/** Live profiles in creation order, the primary one (if any) first. With
 *  `page` the order switches to id ascending (cursor-stable) — the API's
 *  guardrail for very large installs; server pages keep the default. */
export async function listProfiles(page?: { cursor?: number; limit: number }) {
  const profiles = await prisma.profile.findMany({
    orderBy: page
      ? { id: "asc" }
      : [{ isPrimary: "desc" }, { createdAt: "asc" }],
    ...(page ? { take: page.limit } : {}),
    ...(page?.cursor !== undefined
      ? { cursor: { id: page.cursor }, skip: 1 }
      : {}),
    include: { astroSnapshots: { orderBy: { version: "desc" }, take: 1 } },
  });
  return profiles.map((p) => {
    const latest = p.astroSnapshots[0];
    return {
      id: p.id,
      displayName: p.displayName,
      birthDate: dateOnly(p.birthDate),
      timeCertainty: p.timeCertainty,
      sunSign: latest?.sunSign ?? null,
      isSolarChart: latest?.isSolarChart ?? false,
      latestVersion: latest?.version ?? 0,
      isPrimary: p.isPrimary,
      tags: (p.tagsJson as unknown as string[] | null) ?? [],
      lastViewedAt: p.lastViewedAt,
      createdAt: p.createdAt,
      // Lean natal placements for the home page's Today dashboard.
      placements:
        (latest?.placementsJson as unknown as { placements?: Placement[] } | null)
          ?.placements ?? null,
    };
  });
}

/** Snapshot version list for the history UI — newest first. */
export async function listSnapshotVersions(profileId: number) {
  const versions = await prisma.astroSnapshot.findMany({
    where: { profileId },
    orderBy: { version: "desc" },
    select: {
      version: true,
      createdAt: true,
      houseSystem: true,
      isSolarChart: true,
      note: true,
    },
  });
  return versions;
}

/**
 * Mark a profile as the primary chart ("me") — or clear it. At most one
 * profile is primary, enforced here by clearing every flag in the same
 * transaction. False when the profile doesn't exist (maps to 404).
 */
export async function setPrimaryProfile(
  id: number,
  isPrimary: boolean,
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const exists = await tx.profile.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!exists) return false;
    if (isPrimary) {
      await tx.profile.updateMany({
        where: { isPrimary: true, NOT: { id } },
        data: { isPrimary: false },
      });
    }
    await tx.profile.update({ where: { id }, data: { isPrimary } });
    return true;
  });
}

/** Replace the profile's free-form tags — installation metadata, never a
 *  recompute. An empty list clears to NULL, mirroring JournalEntry.tagsJson.
 *  False when the profile doesn't exist (maps to 404). */
export async function setProfileTags(
  id: number,
  tags: string[],
): Promise<boolean> {
  const { count } = await prisma.profile.updateMany({
    where: { id },
    data: { tagsJson: tags.length > 0 ? tags : Prisma.DbNull },
  });
  return count > 0;
}

/** Record a profile-page open — feeds the Today strip's scan cap. Best
 *  effort: bookkeeping must never break a page view. */
export async function touchProfileViewed(id: number): Promise<void> {
  try {
    await prisma.profile.updateMany({
      where: { id },
      data: { lastViewedAt: new Date() },
    });
  } catch {
    // Swallowed deliberately — a view is not a transaction.
  }
}

/**
 * Pure row -> export-shape mappers. Extracted so lib/exportParity.test.ts can
 * check, offline, that every key they emit is a key the importer's zod schemas
 * actually read. Explicit field lists, never spreads: a spread silently widens
 * the export whenever a column lands (that is how deletedAt, id and profileId
 * ended up in export files, and how mood/tags/sky ended up exported but
 * un-imported).
 */
export function exportProfileColumns(p: {
  id: number;
  displayName: string;
  fullBirthName: string | null;
  hebrewBirthName: string | null;
  birthDate: Date;
  birthTime: string | null;
  timeCertainty: Profile["timeCertainty"];
  birthCityGeonameId: number | null;
  birthLat: number;
  birthLng: number;
  tzIana: string;
  utcOffsetMinutes: number;
  offsetOverridden: boolean;
  tagsJson: Prisma.JsonValue;
  createdAt: Date;
}) {
  return {
    id: p.id,
    displayName: p.displayName,
    fullBirthName: p.fullBirthName,
    hebrewBirthName: p.hebrewBirthName,
    birthDate: dateOnly(p.birthDate),
    birthTime: p.birthTime,
    timeCertainty: p.timeCertainty,
    birthCityGeonameId: p.birthCityGeonameId,
    birthLat: p.birthLat,
    birthLng: p.birthLng,
    tzIana: p.tzIana,
    utcOffsetMinutes: p.utcOffsetMinutes,
    offsetOverridden: p.offsetOverridden,
    tagsJson: p.tagsJson,
    createdAt: p.createdAt,
  };
}

export function exportJournalEntry(e: {
  id: number;
  entryDate: Date;
  bodyMd: string;
  mood: JournalEntry["mood"];
  tagsJson: Prisma.JsonValue;
  skyJson: Prisma.JsonValue;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: e.id,
    entryDate: dateOnly(e.entryDate),
    bodyMd: e.bodyMd,
    mood: e.mood,
    tagsJson: e.tagsJson,
    skyJson: e.skyJson,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
  };
}

export function exportLifeEvent(e: {
  id: number;
  title: string;
  eventDate: Date;
  precision: LifeEvent["precision"];
  category: LifeEvent["category"];
  notesMd: string | null;
  skyJson: Prisma.JsonValue;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: e.id,
    title: e.title,
    eventDate: dateOnly(e.eventDate),
    precision: e.precision,
    category: e.category,
    notesMd: e.notesMd,
    skyJson: e.skyJson,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
  };
}

/** A cached AI forecast. Its profile is implied by the file it rides in. */
export function exportForecast(f: {
  id: number;
  profileId: number;
  mode: Forecast["mode"];
  kind: Forecast["kind"];
  periodStart: Date;
  natalVersion: number;
  bodyMd: string;
  modelName: string | null;
  contentVersion: string | null;
  lang: string;
  createdAt: Date;
}) {
  return {
    mode: f.mode,
    kind: f.kind,
    periodStart: dateOnly(f.periodStart),
    natalVersion: f.natalVersion,
    bodyMd: f.bodyMd,
    modelName: f.modelName,
    contentVersion: f.contentVersion,
    lang: f.lang,
    createdAt: f.createdAt,
  };
}

/** A discarded AI reading waiting in the Trash; its snapshot ids are the
 *  exported ones, remapped on import like the live readings'. */
export function exportArchivedReading(r: {
  id: number;
  astroSnapshotId: number;
  numeroSnapshotId: number | null;
  bodyMd: string;
  generator: Reading["generator"];
  modelName: string | null;
  contentVersion: string | null;
  lang: string;
  zodiac: string;
  createdAt: Date;
  discardedAt: Date;
}) {
  return {
    astroSnapshotId: r.astroSnapshotId,
    numeroSnapshotId: r.numeroSnapshotId,
    bodyMd: r.bodyMd,
    generator: r.generator,
    modelName: r.modelName,
    contentVersion: r.contentVersion,
    lang: r.lang,
    zodiac: r.zodiac,
    createdAt: r.createdAt,
    discardedAt: r.discardedAt,
  };
}

/** A pair's cached AI reading. Like a saved relationship it belongs to the
 *  pair, so it lives at the bundle level; its endpoints are exported ids. */
export function exportSynastryReading(r: {
  id: number;
  profileAId: number;
  profileBId: number;
  aVersion: number;
  bVersion: number;
  bodyMd: string;
  modelName: string | null;
  contentVersion: string | null;
  lang: string;
  createdAt: Date;
}) {
  return {
    profileAId: r.profileAId,
    profileBId: r.profileBId,
    aVersion: r.aVersion,
    bVersion: r.bVersion,
    bodyMd: r.bodyMd,
    modelName: r.modelName,
    contentVersion: r.contentVersion,
    lang: r.lang,
    createdAt: r.createdAt,
  };
}

/** Full data export (PRD §4.6): every snapshot version, every reading. */
export async function exportProfile(id: number) {
  const profile = await prisma.profile.findUnique({
    where: { id },
    include: {
      birthCity: true,
      astroSnapshots: {
        orderBy: { version: "asc" },
        include: {
          readings: true,
          readingArchive: { orderBy: { discardedAt: "asc" } },
        },
      },
      numeroSnapshots: { orderBy: { version: "asc" } },
      hebrewSnapshots: { orderBy: { version: "asc" } },
      forecasts: { orderBy: [{ periodStart: "asc" }, { id: "asc" }] },
      // Live rows only, for both: the lib/db.ts client extension narrows
      // top-level `where` but never reaches a nested `include`, so every
      // soft-deleted relation needs its Trash filter spelled out here.
      journalEntries: {
        where: { deletedAt: null },
        orderBy: { entryDate: "asc" },
      },
      lifeEvents: {
        where: { deletedAt: null },
        orderBy: { eventDate: "asc" },
      },
    },
  });
  if (!profile) return null;

  const {
    astroSnapshots,
    numeroSnapshots,
    hebrewSnapshots,
    journalEntries,
    lifeEvents,
    forecasts,
    birthCity,
  } = profile;
  return {
    exportVersion: 1,
    exportedAt: new Date().toISOString(),
    // Device/installation state is deliberately omitted by the mapper:
    // isPrimary is re-chosen after import, deletedAt can't apply (a live
    // profile is never in the trash), and lastViewedAt describes this
    // browser's history, not the chart.
    profile: exportProfileColumns(profile),
    birthCity,
    astroSnapshots: astroSnapshots.map(
      ({ readings: _r, readingArchive: _a, ...s }) => s,
    ),
    numeroSnapshots,
    // Additive (exportVersion stays 1); sparse for pre-feature versions.
    hebrewSnapshots,
    readings: astroSnapshots.flatMap((s) => s.readings),
    // Additive like hebrewSnapshots (Phase 3g journal notes).
    journalEntries: journalEntries.map(exportJournalEntry),
    // Additive like journalEntries; live rows only.
    lifeEvents: lifeEvents.map(exportLifeEvent),
    // Paid AI text, additive like the rest: the cached period forecasts and
    // the discarded readings still restorable from the Trash.
    forecasts: forecasts.map(exportForecast),
    readingArchive: astroSnapshots.flatMap((s) =>
      s.readingArchive.map(exportArchivedReading),
    ),
  };
}

export type ProfileExport = NonNullable<Awaited<ReturnType<typeof exportProfile>>>;

/** Every live profile's export in one bundle (the Settings "Export all"
 *  button); each element is exactly the single-profile export shape, so the
 *  importer restores them one by one. */
export async function exportAllProfiles() {
  const ids = await prisma.profile.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  const profiles: ProfileExport[] = [];
  for (const { id } of ids) {
    const data = await exportProfile(id);
    if (data) profiles.push(data);
  }
  // Saved relationships are a property of a *pair*, so they have no meaning
  // in a single-profile export and live only at the bundle level. Their
  // endpoints are exported profile ids, remapped on import. Relationship is
  // not a soft-delete model, so the live-profile filter is named here: a
  // pair with a trashed side would carry its label and note into the file.
  const relationships = await prisma.relationship.findMany({
    where: { a: { deletedAt: null }, b: { deletedAt: null } },
    orderBy: { id: "asc" },
    select: {
      aId: true,
      bId: true,
      kind: true,
      label: true,
      note: true,
      createdAt: true,
    },
  });
  // A pair's cached AI reading, under the same both-sides-live rule.
  const synastryReadings = await prisma.synastryReading.findMany({
    where: { profileA: { deletedAt: null }, profileB: { deletedAt: null } },
    orderBy: { id: "asc" },
  });
  return {
    exportVersion: 1 as const,
    bundle: true as const,
    exportedAt: new Date().toISOString(),
    profiles,
    relationships,
    synastryReadings: synastryReadings.map(exportSynastryReading),
  };
}

/**
 * Delete a profile (PRD §4.6) — into the Trash: the row is flagged, not
 * removed, so the action is undoable from Settings → Trash. Purging from
 * the Trash is the hard delete that cascades through snapshots and readings.
 */
export async function deleteProfile(id: number): Promise<boolean> {
  return softDeleteProfile(id);
}
