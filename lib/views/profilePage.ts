import {
  DEFAULT_ORBS,
  MINOR_ASPECTS,
  PLANETS,
  astronomyEngineProvider,
  declinationsAt,
  detectAngleAspects,
  detectAntiscia,
  detectAspects,
  detectDeclinationAspects,
  detectPatterns,
  eastPoint,
  meanObliquity,
  norm360,
  overlayHouses,
  partOfFortunePlacement,
  partOfSpiritPlacement,
  pointsAt,
  signOf,
  vertex,
  type Planet,
} from "@astralsync/astro-core";
import { personalYear, pinnacles } from "@astralsync/numero-core";
import { nextHebrewBirthday } from "@astralsync/hebrew-core";
import type { HebrewBirthday } from "@/components/mazal/MazalPanel";
import { buildAspectMotion } from "@/lib/aspectMotion";
import { computeChartStats } from "@/lib/chartStats";
import {
  getEntry,
  resolveChartStatsProse,
  resolveReading,
} from "@/lib/content";
import { computeArcPeriods } from "@/lib/eventLords";
import { civilFromDate } from "@/lib/forecast";
import { resolveHebrewReading } from "@/lib/hebrewReading";
import { contentIndexForUi } from "@/lib/localizedContent";
import { loadZodiacSettings } from "@/lib/appSettings";
import { chartForDisplay, chartNakshatras, pointsForDisplay } from "@/lib/zodiac";
import { llmClient } from "@/lib/llmConfig";
import {
  ensureHebrewSnapshot,
  getProfileView,
  listSnapshotVersions,
  touchProfileViewed,
} from "@/lib/snapshots";
import {
  toNumeroReadingInput,
  toStoredHebrewGematria,
  toStoredMazal,
  toWheelChart,
} from "@/lib/view-types";

/**
 * Everything the profile page renders, computed where the data lives (the
 * server, or in-process in the Android build). Formerly the body of the
 * server page app/profiles/[id]/page.tsx; the client page now fetches it
 * from GET /api/views/profile. Null ⇔ no such profile/version.
 */
export async function loadProfilePage(id: number, version: number | undefined) {
  // Lazy backfill for pre-feature profiles (latest version only, write-once
  // create, no-op after the first view) — getProfileView stays a pure read.
  await ensureHebrewSnapshot(id);
  // Feeds the Today strip's scan cap (most-recently-viewed); best effort.
  await touchProfileViewed(id);
  const [view, versions] = await Promise.all([
    getProfileView(id, version),
    listSnapshotVersions(id),
  ]);
  if (!view) return null;

  // `chart` is the stored chart, tropical: what the Transits, Cycles and
  // Journal tabs measure against. `shown` is the same chart in the zodiac
  // the reader chose (lib/zodiac.ts) — the Chart tab, the Big Three and the
  // Reading are built from it.
  const chart = toWheelChart(view.astro);
  const zodiac = await loadZodiacSettings();
  const shown = chartForDisplay(chart, zodiac);
  // Shape, hemispheres, balance, dispositors, house rulers — read-time like
  // the patterns, from the placements and cusps as shown.
  const stats = computeChartStats(shown.placements, shown.houses);
  // The life-arc bands: releasing and firdaria periods from birth. Cheap
  // (calendar arithmetic, no ephemeris search) and server-side, so the Life
  // events tab needs no extra round trip. Null on a solar chart.
  const arcPeriods = computeArcPeriods(chart, new Date());
  // Calculated points (nodes, Lilith) are ephemeral: recomputed from the
  // stored instant on every read, never persisted. Both node variants ship
  // so the client toggle needs no round trip.
  const birthUtc = new Date(chart.input.utc);
  const cusps = chart.houses?.cusps ?? null;
  const points = {
    mean: overlayHouses(pointsAt(birthUtc, "mean"), cusps),
    true: overlayHouses(pointsAt(birthUtc, "true"), cusps),
  };
  // The lots need an Ascendant, so solar charts skip them. Identical in both
  // node variants — Fortune and Spirit don't involve the nodes.
  if (chart.houses && cusps) {
    const sunLon = chart.placements.find((p) => p.planet === "sun")!.longitude;
    const moonLon = chart.placements.find((p) => p.planet === "moon")!.longitude;
    const lots = overlayHouses(
      [
        partOfFortunePlacement(chart.houses.ascendant, sunLon, moonLon, cusps),
        partOfSpiritPlacement(chart.houses.ascendant, sunLon, moonLon, cusps),
      ],
      cusps,
    );
    points.mean.push(...lots);
    points.true.push(...lots);
    // The Vertex and East Point — the "third angles" — join the points ring
    // (read-time like the lots; they need the birth time and place).
    const eps = meanObliquity(birthUtc);
    const ramc = norm360(
      astronomyEngineProvider.siderealTimeDeg(birthUtc) + chart.input.longitude,
    );
    const vxLon = vertex(ramc, chart.input.latitude, eps);
    const epLon = eastPoint(ramc, eps);
    const extraAngles = overlayHouses(
      [
        { point: "vertex" as const, longitude: vxLon, sign: signOf(vxLon), degreeInSign: norm360(vxLon) % 30, house: null, retrograde: false },
        { point: "east_point" as const, longitude: epLon, sign: signOf(epLon), degreeInSign: norm360(epLon) % 30, house: null, retrograde: false },
      ],
      cusps,
    );
    points.mean.push(...extraAngles);
    points.true.push(...extraAngles);
  }
  // Everything above was reckoned tropically; move the points with the
  // chart and seat them in its houses.
  if (shown.display) {
    const shownCusps = shown.houses?.cusps ?? null;
    points.mean = overlayHouses(pointsForDisplay(points.mean, shown.display), shownCusps);
    points.true = overlayHouses(pointsForDisplay(points.true, shown.display), shownCusps);
  }
  // Read-time aspect extras, like the minor overlay: aspects to the ASC/MC
  // (houses permitting) and birth-instant applying/separating verdicts for
  // the table view. Angle rows get no verdict — natally the angles move a
  // degree every four minutes, so a planet-speed answer would mislead.
  const minorAspects = detectAspects(chart.placements, DEFAULT_ORBS, MINOR_ASPECTS);
  const angleAspects = chart.houses
    ? detectAngleAspects(chart.placements, chart.houses, DEFAULT_ORBS)
    : [];
  // Declinations + parallels: the north–south dimension, read-time at the
  // fixed 1° declination orb (out-of-bounds flagged past the obliquity).
  const declinationRows = declinationsAt(birthUtc);
  const declinations = {
    rows: declinationRows,
    aspects: detectDeclinationAspects(declinationRows),
  };
  // Solstitial-axis reflections, same read-time contract (fixed 1° orb).
  const antisciaContacts = detectAntiscia(chart.placements);
  const speeds = Object.fromEntries(
    PLANETS.map((p) => [p, astronomyEngineProvider.longitudeSpeed(p, birthUtc)]),
  ) as Record<Planet, number>;
  const aspectMotion = buildAspectMotion(
    [...chart.aspects, ...minorAspects],
    Object.fromEntries(chart.placements.map((p) => [p.planet, p.longitude])),
    speeds,
  );
  const latestVersion = versions[0]?.version ?? view.astro.version;
  const isLatest = view.astro.version === latestVersion;
  const { profile } = view;
  const numeroInput = toNumeroReadingInput(view.numero);
  const contentIndex = await contentIndexForUi();
  const reading = resolveReading(
    shown,
    numeroInput,
    view.astro.contentVersion,
    contentIndex,
  );
  // Name-number prose for the Numerology tab, resolved here because the
  // content loader is server-only (the panel is a client component).
  const prose = (key: string | null) => {
    const entry = key === null ? null : getEntry(contentIndex, key);
    return entry ? { title: entry.title, bodyMd: entry.bodyMd } : null;
  };
  // Cycles prose: the four pinnacles and challenges are fixed by the birth
  // date; the personal year is the client's (it computes "today"), so send
  // the years either side of the server's too — a browser across New Year
  // from the server still finds its year.
  const [by, bm, bd] = view.profile.birthDate.split("-").map(Number);
  const birth = { year: by, month: bm, day: bd };
  const thisYear = new Date().getFullYear();
  const byNumber = (category: string, numbers: number[]) =>
    Object.fromEntries(
      [...new Set(numbers)].flatMap((n) => {
        const entry = prose(`${category}/${n}`);
        return entry ? [[n, entry]] : [];
      }),
    );
  const pinnacleList = pinnacles(birth);
  const numeroProse = {
    lifePath: prose(`life_path/${view.numero.lifePath}`),
    cycles: {
      personalYear: byNumber(
        "personal_year",
        [thisYear - 1, thisYear, thisYear + 1].map(
          (y) => personalYear(birth, y).value,
        ),
      ),
      pinnacle: byNumber(
        "pinnacle",
        pinnacleList.map((p) => p.number.value),
      ),
      challenge: byNumber(
        "challenge",
        pinnacleList.map((p) => p.challenge),
      ),
    },
    destiny: prose(
      numeroInput.destiny ? `destiny/${numeroInput.destiny.value}` : null,
    ),
    soulUrge: prose(
      numeroInput.soulUrge ? `soul_urge/${numeroInput.soulUrge.value}` : null,
    ),
  };
  const llmEnabled = (await llmClient()) !== null;
  // Null for historical versions computed before the Mazal feature.
  const hebrewReading = view.hebrew
    ? resolveHebrewReading(
        toStoredMazal(view.hebrew),
        toStoredHebrewGematria(view.hebrew),
        view.hebrew.contentVersion,
        contentIndex,
      )
    : null;
  // The next ten Hebrew birthdays (the first is the one the Mazal tab names;
  // all ten feed its calendar export), from the sunset-adjusted Hebrew date
  // of birth as the snapshot stores it. Computed here, on the server's
  // today, so hebcal stays out of the profile page's client bundle.
  const hebrewBirthdays: HebrewBirthday[] = [];
  if (view.hebrew) {
    const birth = toStoredMazal(view.hebrew).hebrewDate.effective;
    let from = civilFromDate(new Date());
    for (let i = 0; i < 10; i++) {
      const next = nextHebrewBirthday(birth, from);
      hebrewBirthdays.push(next);
      const after = new Date(Date.UTC(next.civil.year, next.civil.month - 1, next.civil.day + 1));
      from = {
        year: after.getUTCFullYear(),
        month: after.getUTCMonth() + 1,
        day: after.getUTCDate(),
      };
    }
  }
  const hebrewBirthday = hebrewBirthdays[0] ?? null;

  return {
    profile,
    astro: view.astro,
    numero: view.numero,
    hebrew: view.hebrew,
    numeroProse,
    chart,
    shown,
    zodiac,
    nakshatras: chartNakshatras(shown),
    arcPeriods,
    points,
    patterns: detectPatterns(shown.placements),
    stats,
    statsProse: resolveChartStatsProse(stats, contentIndex),
    minorAspects,
    angleAspects,
    declinations,
    antisciaContacts,
    aspectMotion,
    versions,
    isLatest,
    latestVersion,
    reading,
    hebrewReading,
    hebrewBirthday,
    hebrewBirthdays,
    llmEnabled,
  };
}

export type ProfilePageData = NonNullable<Awaited<ReturnType<typeof loadProfilePage>>>;
