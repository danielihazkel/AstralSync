import { resolveMoonPhaseProse } from "@/lib/content";

/**
 * The day almanac's only server data: the moon-phase prose (the content
 * loader is server-only). Everything else computes in the browser, and the
 * date itself is validated client-side.
 */
export function loadCalendarDayPage() {
  return { moonPhaseProse: resolveMoonPhaseProse() };
}

export type CalendarDayPageData = ReturnType<typeof loadCalendarDayPage>;
