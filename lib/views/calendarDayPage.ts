import { resolveMoonPhaseProse } from "@/lib/content";
import { contentIndexForUi } from "@/lib/localizedContent";

/**
 * The day almanac's only server data: the moon-phase prose (the content
 * loader is server-only). Everything else computes in the browser, and the
 * date itself is validated client-side.
 */
export async function loadCalendarDayPage() {
  return { moonPhaseProse: resolveMoonPhaseProse(await contentIndexForUi()) };
}

export type CalendarDayPageData = Awaited<ReturnType<typeof loadCalendarDayPage>>;
