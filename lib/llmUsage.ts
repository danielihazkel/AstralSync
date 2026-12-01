/**
 * The AI usage ledger: how many tokens each feature has spent with each
 * model, month by month — the app's own count, from the usage numbers every
 * provider reply carries. Kept as one small JSON document in the settings
 * table (lib/appSettings.ts), aggregated rather than per call: the panel
 * only ever asks "this month, by feature, by model".
 *
 * Pure and client-safe. Costs are an estimate from an editable price table
 * (lib/llmPrices.ts); the provider's invoice is the truth.
 */

import { costOf, type ModelPrice } from "./llmPrices";

/** What the app asks a model to do — the ledger's first axis. */
export const USAGE_FEATURES = [
  "reading",
  "chat",
  "forecast",
  "hebrew_reading",
  "life_story",
  "synastry",
  "other",
] as const;
export type UsageFeature = (typeof USAGE_FEATURES)[number];

/** One provider reply's token counts, as lib/llm.ts reports them. */
export interface UsageEvent {
  provider: string;
  model: string;
  kind: string;
  feature?: string;
  input?: number;
  output?: number;
  cacheRead?: number;
  cacheWrite?: number;
}

export interface UsageBucket {
  calls: number;
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
}

/** month ("2026-12") → "feature|model" → totals. */
export type UsageLedger = Record<string, Record<string, UsageBucket>>;

/** A year of months is plenty to see a trend; older ones are dropped. */
export const USAGE_MONTHS_KEPT = 12;

export function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

const count = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v) : 0;

function isFeature(v: unknown): v is UsageFeature {
  return (USAGE_FEATURES as readonly unknown[]).includes(v);
}

/** The ledger with one more reply counted. Never mutates its input. */
export function addUsage(ledger: UsageLedger, e: UsageEvent, now: Date): UsageLedger {
  const month = monthKey(now);
  const feature: UsageFeature = isFeature(e.feature) ? e.feature : "other";
  const key = `${feature}|${e.model}`;
  const before = ledger[month]?.[key];
  const bucket: UsageBucket = {
    calls: (before?.calls ?? 0) + 1,
    input: (before?.input ?? 0) + count(e.input),
    output: (before?.output ?? 0) + count(e.output),
    cacheRead: (before?.cacheRead ?? 0) + count(e.cacheRead),
    cacheWrite: (before?.cacheWrite ?? 0) + count(e.cacheWrite),
  };
  const next: UsageLedger = { ...ledger, [month]: { ...ledger[month], [key]: bucket } };
  const months = Object.keys(next).sort();
  for (const old of months.slice(0, Math.max(0, months.length - USAGE_MONTHS_KEPT))) {
    delete next[old];
  }
  return next;
}

/** A stored ledger read back defensively: anything malformed is dropped. */
export function parseLedger(raw: unknown): UsageLedger {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return {};
  const out: UsageLedger = {};
  for (const [month, rows] of Object.entries(raw)) {
    if (!/^\d{4}-\d{2}$/.test(month)) continue;
    if (typeof rows !== "object" || rows === null || Array.isArray(rows)) continue;
    const kept: Record<string, UsageBucket> = {};
    for (const [key, b] of Object.entries(rows as Record<string, unknown>)) {
      if (!key.includes("|") || typeof b !== "object" || b === null) continue;
      const v = b as Record<string, unknown>;
      kept[key] = {
        calls: count(v.calls),
        input: count(v.input),
        output: count(v.output),
        cacheRead: count(v.cacheRead),
        cacheWrite: count(v.cacheWrite),
      };
    }
    if (Object.keys(kept).length > 0) out[month] = kept;
  }
  return out;
}

export interface UsageRow extends UsageBucket {
  feature: UsageFeature;
  model: string;
  /** Estimated US dollars, or null when the model has no price on file. */
  cost: number | null;
}

/** One month's rows, most expensive first (unpriced rows by output size). */
export function monthRows(
  ledger: UsageLedger,
  month: string,
  prices: Record<string, ModelPrice>,
): UsageRow[] {
  const rows: UsageRow[] = Object.entries(ledger[month] ?? {}).map(([key, bucket]) => {
    const split = key.indexOf("|");
    const feature = key.slice(0, split);
    const model = key.slice(split + 1);
    const price = prices[model];
    return {
      ...bucket,
      feature: isFeature(feature) ? feature : "other",
      model,
      cost: price ? costOf(bucket, price) : null,
    };
  });
  return rows.sort(
    (a, b) => (b.cost ?? -1) - (a.cost ?? -1) || b.output - a.output || a.model.localeCompare(b.model),
  );
}

export interface UsageTotals extends UsageBucket {
  /** Sum over the rows that have a price. */
  cost: number;
  /** True when some row had no price, so the cost is a floor. */
  partial: boolean;
}

export function totalsOf(rows: UsageRow[]): UsageTotals {
  const t: UsageTotals = {
    calls: 0,
    input: 0,
    output: 0,
    cacheRead: 0,
    cacheWrite: 0,
    cost: 0,
    partial: false,
  };
  for (const r of rows) {
    t.calls += r.calls;
    t.input += r.input;
    t.output += r.output;
    t.cacheRead += r.cacheRead;
    t.cacheWrite += r.cacheWrite;
    if (r.cost === null) t.partial = true;
    else t.cost += r.cost;
  }
  return t;
}
