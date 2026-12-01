import {
  astronomyEngineProvider,
  declinationsAt,
  detectAngleAspects,
  detectAntiscia,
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
} from "@astralsync/astro-core";
import { computeChartStats } from "@/lib/chartStats";
import { resolveReading } from "@/lib/content";
import { contentIndexForUi } from "@/lib/localizedContent";
import { chartDignities, hasAnyDignity } from "@/lib/dignityDisplay";
import { getProfileView } from "@/lib/snapshots";
import { toNumeroReadingInput, toWheelChart } from "@/lib/view-types";

/**
 * Everything the printable chart report renders, composed from the stored
 * pieces with the same lib calls as the profile page (no data duplication).
 * Formerly the body of the server page app/profiles/[id]/print/page.tsx;
 * the client page now fetches it from GET /api/views/profile-print.
 * Null ⇔ no such profile.
 */
export async function loadProfilePrintPage(id: number) {
  const view = await getProfileView(id);
  if (!view) return null;

  const chart = toWheelChart(view.astro);
  const birthUtc = new Date(chart.input.utc);
  // Read-time like the profile page — never part of the stored aspect list.
  const angleAspects = chart.houses
    ? detectAngleAspects(chart.placements, chart.houses)
    : [];
  const cusps = chart.houses?.cusps ?? null;
  const points = {
    mean: overlayHouses(pointsAt(birthUtc, "mean"), cusps),
    true: overlayHouses(pointsAt(birthUtc, "true"), cusps),
  };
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
    // Vertex and East Point, same read-time contract as the profile page.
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
  const { profile } = view;
  const numeroInput = toNumeroReadingInput(view.numero);
  const reading = resolveReading(
    chart,
    numeroInput,
    view.astro.contentVersion,
    await contentIndexForUi(),
  );
  const dignities = chartDignities(chart.placements);
  // Read-time declinations: OOB tags on placements, parallels in the list.
  const declinationRows = declinationsAt(birthUtc);
  const outOfBounds = declinationRows
    .filter((d) => d.outOfBounds)
    .map((d) => d.planet);
  const declinationAspects = detectDeclinationAspects(declinationRows);
  const antisciaContacts = detectAntiscia(chart.placements);

  return {
    profile,
    chart,
    points,
    angleAspects,
    patterns: detectPatterns(chart.placements),
    stats: computeChartStats(chart.placements, chart.houses),
    reading,
    llmReading: view.astro.llmReading,
    numeroInput,
    dignities,
    showDignities: hasAnyDignity(dignities),
    /** Planets out of bounds (a list: a Set does not survive the wire). */
    outOfBounds,
    declinationAspects,
    antisciaContacts,
  };
}

export type ProfilePrintPageData = NonNullable<
  Awaited<ReturnType<typeof loadProfilePrintPage>>
>;
