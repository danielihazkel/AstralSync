import { resolveMoonPhaseProse } from "@/lib/content";
import { contentIndexForUi } from "@/lib/localizedContent";
import { listDayEventsForProfiles } from "@/lib/lifeEvents";
import { listProfiles } from "@/lib/snapshots";
import { capTodayProfiles } from "@/lib/todayCap";

/**
 * Everything the home page renders. Formerly the body of the server page
 * app/page.tsx; the client page now fetches it from GET /api/views/home.
 */
export async function loadHomePage() {
  // listProfiles() puts the primary profile first, so every consumer below
  // inherits "me first" for free.
  const all = await listProfiles();
  const primaryId = all.find((p) => p.isPrimary)?.id ?? null;
  // Scan guardrail: the Today strip computes for the primary + most
  // recently viewed charts; the rest stay in the list below, unscanned.
  const todayScan = capTodayProfiles(all.filter((p) => p.placements !== null));
  // Day-dated life events of the same charts, for "Hebrew anniversary
  // today" on the strip.
  const anniversaryEvents = await listDayEventsForProfiles(
    todayScan.shown.map((p) => p.id),
  );
  return {
    // The placements only feed the Today strip; the list doesn't need them.
    profiles: all.map(({ placements: _placements, ...p }) => p),
    primaryId,
    todayProfiles: todayScan.shown.map((p) => ({
      id: p.id,
      displayName: p.displayName,
      placements: p.placements!,
    })),
    hiddenCount: todayScan.hiddenCount,
    anniversaryEvents,
    moonPhaseProse: resolveMoonPhaseProse(await contentIndexForUi()),
  };
}

export type HomePageData = Awaited<ReturnType<typeof loadHomePage>>;
