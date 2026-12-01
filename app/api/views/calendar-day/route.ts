import { viewResponse } from "@/lib/viewCodec";
import { loadCalendarDayPage } from "@/lib/views/calendarDayPage";

/** GET — the day almanac's props (lib/views/calendarDayPage.ts). */
export async function GET() {
  return viewResponse(loadCalendarDayPage());
}
