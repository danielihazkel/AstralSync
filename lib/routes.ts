/**
 * Every in-app URL that carries a record id or date. Pages identify their
 * record by query string (`/profile?id=3`) rather than a dynamic segment
 * (`/profiles/3`): the Android app ships a static export, which can only
 * contain pages known at build time. The old segment URLs redirect on the
 * web build (next.config.ts). Client-safe.
 */

function withQuery(path: string, params: Record<string, string | number | null | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== null && v !== undefined && v !== "") q.set(k, String(v));
  }
  const s = q.toString();
  return s ? `${path}?${s}` : path;
}

export function profileHref(
  id: number,
  opts: { version?: number | null; tab?: string | null; hash?: string } = {},
): string {
  const base = withQuery("/profile", { id, version: opts.version, tab: opts.tab });
  return opts.hash ? `${base}#${opts.hash}` : base;
}

export type ProfileSubpage =
  | "edit"
  | "birth-time"
  | "print"
  | "print/cycles"
  | "relocation";

export function profileSubpageHref(
  id: number,
  page: ProfileSubpage,
  params: Record<string, string | number | null | undefined> = {},
): string {
  return withQuery(`/profile/${page}`, { id, ...params });
}

/** The day almanac for a civil date ("YYYY-MM-DD"). */
export function calendarDayHref(date: string): string {
  return withQuery("/calendar/day", { date });
}
