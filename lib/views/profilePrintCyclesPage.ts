import { getCyclesView } from "@/lib/cycles";
import { resolveCyclesProse } from "@/lib/cyclesProse";
import { contentIndexForUi } from "@/lib/localizedContent";
import { getProfileView } from "@/lib/snapshots";
import { toWheelChart } from "@/lib/view-types";

/**
 * Everything the year-ahead ("cycles") report renders: the cycles computed
 * fresh for the current moment, with the same library prose as the Cycles
 * tab. Formerly the body of the server page
 * app/profiles/[id]/print/cycles/page.tsx; the client page now fetches it
 * from GET /api/views/profile-print-cycles. Null ⇔ no such profile.
 */
export async function loadProfilePrintCyclesPage(id: number) {
  const view = await getProfileView(id);
  if (!view) return null;
  const cycles = await getCyclesView(id);
  if (!cycles) return null;

  const chart = toWheelChart(view.astro);
  return {
    profile: view.profile,
    cycles,
    prose: resolveCyclesProse(cycles, await contentIndexForUi()),
    /** Natal placements for the client-computed exact-transit list. */
    placements: chart.placements,
  };
}

export type ProfilePrintCyclesPageData = NonNullable<
  Awaited<ReturnType<typeof loadProfilePrintCyclesPage>>
>;
