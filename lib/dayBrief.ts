/**
 * The home card's daily AI brief: whether to write it without being asked.
 * A per-browser preference, off by default — an AI call costs money and
 * sends the chart to a provider, so it only ever happens unprompted after
 * the reader has switched this on and has already accepted the AI
 * disclosure (lib/llmDisclosure.ts).
 *
 * Client-safe; every storage access is guarded.
 */

export const AUTO_BRIEF_KEY = "home.autoBrief";
export const AUTO_BRIEF_LAST_KEY = "home.autoBrief.last";

export function loadAutoBrief(): boolean {
  try {
    return localStorage.getItem(AUTO_BRIEF_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveAutoBrief(on: boolean): void {
  try {
    if (on) localStorage.setItem(AUTO_BRIEF_KEY, "1");
    else localStorage.removeItem(AUTO_BRIEF_KEY);
  } catch {
    // Blocked storage: the switch simply does not stick.
  }
}

/**
 * Whether today's brief should be written now, unasked. Once per civil
 * date: an attempt that failed (offline, provider down) is not retried
 * until tomorrow, so a broken key can never loop on spend.
 */
export function autoBriefDue(input: {
  enabled: boolean;
  disclosed: boolean;
  lastAttempt: string | null;
  date: string;
}): boolean {
  return input.enabled && input.disclosed && input.lastAttempt !== input.date;
}

export function loadLastAttempt(): string | null {
  try {
    return localStorage.getItem(AUTO_BRIEF_LAST_KEY);
  } catch {
    return null;
  }
}

export function saveLastAttempt(date: string): void {
  try {
    localStorage.setItem(AUTO_BRIEF_LAST_KEY, date);
  } catch {
    // Blocked storage: at worst the brief is attempted again on reload.
  }
}
