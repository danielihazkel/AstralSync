import { loadUiLanguage } from "@/lib/appSettings";
import { loadLocalizedIndex, resolveMoonPhaseProse, type ContentIndex } from "@/lib/content";
import { civilFromDate, formatCivil, periodFor, type CivilDate } from "@/lib/forecast";
import { computeForecastSky } from "@/lib/forecastSky";
import { getForecast, getLatestNatal } from "@/lib/forecastStore";
import { listJournalEntries } from "@/lib/journal";
import { listDayEventsForProfiles } from "@/lib/lifeEvents";
import { llmClient } from "@/lib/llmConfig";
import { buildMyDay, parseCivilDate, type MyDay } from "@/lib/personalDay";
import { listProfiles } from "@/lib/snapshots";
import { capTodayProfiles } from "@/lib/todayCap";
import type { UiLanguage } from "@/lib/appSettingsMeta";

/**
 * "Your day" for the primary profile (lib/personalDay.ts): its transits
 * today with the library's text, the personal numbers, the stored day
 * forecast and today's note. Null when the profile has no chart yet.
 */
async function loadMyDay(
  profile: { id: number; displayName: string; birthDate: string },
  today: CivilDate,
  index: ContentIndex,
  lang: UiLanguage,
): Promise<MyDay | null> {
  const natal = await getLatestNatal(profile.id);
  if (!natal) return null;
  const date = formatCivil(today);
  const period = periodFor("day", "western", today);
  const sky = computeForecastSky("western", period, natal, index);
  if (sky.mode !== "western") return null;
  const [forecast, notes, llm] = await Promise.all([
    getForecast(profile.id, "western", "day", period.start, lang),
    listJournalEntries(profile.id, { from: date, to: date }),
    llmClient(),
  ]);
  return buildMyDay({
    profile,
    today,
    date,
    summary: sky.summary,
    prose: sky.prose,
    index,
    forecastBodyMd: forecast?.bodyMd ?? null,
    llmEnabled: llm !== null,
    notes: notes ?? [],
  });
}

/**
 * Everything the home page renders. Formerly the body of the server page
 * app/page.tsx; the client page now fetches it from GET /api/views/home.
 *
 * `date` is the browser's civil today ("YYYY-MM-DD"): "your day" is the
 * user's day, not the server's. Omitted or malformed, the server's today
 * stands in.
 */
export async function loadHomePage(date?: string | null) {
  // listProfiles() puts the primary profile first, so every consumer below
  // inherits "me first" for free.
  const all = await listProfiles();
  const primary = all.find((p) => p.isPrimary) ?? null;
  const primaryId = primary?.id ?? null;
  // Scan guardrail: the Today strip computes for the primary + most
  // recently viewed charts; the rest stay in the list below, unscanned.
  const todayScan = capTodayProfiles(all.filter((p) => p.placements !== null));
  // Day-dated life events of the same charts, for "Hebrew anniversary
  // today" on the strip.
  const anniversaryEvents = await listDayEventsForProfiles(
    todayScan.shown.map((p) => p.id),
  );
  const lang = await loadUiLanguage();
  const index = loadLocalizedIndex(lang);
  const today = parseCivilDate(date) ?? civilFromDate(new Date());
  return {
    // The placements only feed the Today strip; the list doesn't need them.
    profiles: all.map(({ placements: _placements, ...p }) => p),
    primaryId,
    /** The primary profile's day; null with no primary profile (or none
     *  with a chart) — the page then offers to pick one. */
    me: primary ? await loadMyDay(primary, today, index, lang) : null,
    todayProfiles: todayScan.shown.map((p) => ({
      id: p.id,
      displayName: p.displayName,
      placements: p.placements!,
    })),
    hiddenCount: todayScan.hiddenCount,
    anniversaryEvents,
    moonPhaseProse: resolveMoonPhaseProse(index),
  };
}

export type HomePageData = Awaited<ReturnType<typeof loadHomePage>>;
