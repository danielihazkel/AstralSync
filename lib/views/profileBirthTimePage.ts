import { listLifeEvents } from "@/lib/lifeEvents";
import {
  decisiveness,
  scoreCandidates,
  sensitivity,
  sweepCandidates,
  sweepNotes,
  topCandidates,
  usableEventCount,
  type CandidateChart,
} from "@/lib/rectification";
import { getProfileView } from "@/lib/snapshots";

/** The windows on offer, in minutes either side ("day" = the whole day). */
const WINDOWS = [
  { key: "30", label: "±30 min", half: 30, step: 1 },
  { key: "120", label: "±2 hours", half: 120, step: 2 },
  { key: "360", label: "±6 hours", half: 360, step: 3 },
  { key: "day", label: "Whole day", half: null, step: 4 },
] as const;

/**
 * Everything the birth-time page renders: the sensitivity sweep and the
 * rectification scores, recomputed per request from the stored birth data
 * and the current life events. Formerly the body of the server page
 * app/profiles/[id]/birth-time/page.tsx; the client page now fetches it
 * from GET /api/views/profile-birth-time. Null ⇔ no such profile.
 */
export async function loadProfileBirthTimePage(
  id: number,
  requested: string | undefined,
) {
  const view = await getProfileView(id);
  if (!view) return null;
  const { profile } = view;

  const recorded =
    profile.birthTime === null
      ? null
      : Number(profile.birthTime.slice(0, 2)) * 60 + Number(profile.birthTime.slice(3, 5));

  // Default window by how much the time is trusted.
  const fallback =
    profile.timeCertainty === "exact" ? "30" : profile.timeCertainty === "approx" ? "120" : "day";
  const win =
    WINDOWS.find((w) => w.key === requested && (w.half === null || recorded !== null)) ??
    WINDOWS.find((w) => w.key === fallback)!;
  const [from, to] =
    win.half === null || recorded === null
      ? [0, 24 * 60 - 1]
      : [recorded - win.half, recorded + win.half];

  const [year, month, day] = profile.birthDate.split("-").map(Number);
  const place = {
    birthDate: { year, month, day },
    tzIana: profile.tzIana,
    lat: profile.birthLat,
    lng: profile.birthLng,
    overrideOffsetMinutes: profile.offsetOverridden ? profile.utcOffsetMinutes : null,
  };
  const candidates = sweepCandidates(
    place,
    from,
    to,
    win.step,
    recorded === null ? [] : [recorded],
  );
  const notes = sweepNotes(place, from, to);
  const sens = sensitivity(candidates);
  const byMinute = new Map<number, CandidateChart>(candidates.map((c) => [c.minutes, c]));

  const events = (await listLifeEvents(id)) ?? [];
  const usable = usableEventCount(events);
  const scored = usable >= 3 ? scoreCandidates(candidates, events, place) : [];
  const top = topCandidates(scored, 3, 20);
  const verdict = decisiveness(scored);

  return {
    profile: {
      id: profile.id,
      displayName: profile.displayName,
      birthTime: profile.birthTime,
      timeCertainty: profile.timeCertainty,
    },
    recorded,
    /** The active window's key, and the windows on offer for this profile. */
    windowKey: win.key,
    windows: WINDOWS.filter((w) => w.half === null || recorded !== null).map(
      (w) => ({ key: w.key, label: w.label }),
    ),
    notes,
    sens,
    /** The swept range: the first and last candidate minutes. */
    firstMinutes: candidates[0].minutes,
    lastMinutes: candidates[candidates.length - 1].minutes,
    usable,
    // The chart needs only each candidate's score; the hits ride on the
    // top picks alone (a whole-day sweep is hundreds of candidates).
    scored: scored.map((s) => ({ minutes: s.minutes, score: s.score })),
    top: top.map((t) => {
      const c = byMinute.get(t.minutes)!;
      return { ...t, ascendant: c.ascendant, mc: c.mc };
    }),
    // JSON has no Infinity (a zero median with a positive best): null.
    verdict: {
      verdict: verdict.verdict,
      ratio: Number.isFinite(verdict.ratio) ? verdict.ratio : null,
    },
    eventTitles: Object.fromEntries(events.map((e) => [e.id, e.title])) as Record<
      number,
      string
    >,
  };
}

export type ProfileBirthTimePageData = NonNullable<
  Awaited<ReturnType<typeof loadProfileBirthTimePage>>
>;
