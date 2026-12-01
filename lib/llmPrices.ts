/**
 * Approximate prices for the usage panel's cost column — US dollars per
 * million tokens. A starting point, not a bill: prices change, discounts and
 * taxes are not modelled, and the Settings panel lets every figure be
 * edited (and a price added for any model the ledger has seen).
 *
 * The Anthropic rows are the published first-party API rates as of
 * PRICES_AS_OF; cache reads and writes are billed at their own rates (a
 * five-minute cache write is 1.25× the input rate). Models from other
 * providers start without a price — the panel shows their token counts and
 * asks for one — rather than with a figure this file could not source.
 *
 * Pure and client-safe.
 */

export interface ModelPrice {
  input: number;
  output: number;
  /** Defaults to the input rate when absent. */
  cacheRead?: number;
  cacheWrite?: number;
}

export const PRICES_AS_OF = "2026-11-03";

export const DEFAULT_PRICES: Record<string, ModelPrice> = {
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
  // Prompts up to 100K tokens — every prompt this app sends.
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
};

const PER_MILLION = 1_000_000;

export function costOf(
  tokens: { input: number; output: number; cacheRead: number; cacheWrite: number },
  price: ModelPrice,
): number {
  return (
    (tokens.input * price.input +
      tokens.output * price.output +
      tokens.cacheRead * (price.cacheRead ?? price.input) +
      tokens.cacheWrite * (price.cacheWrite ?? price.input)) /
    PER_MILLION
  );
}

const rate = (v: unknown): number | undefined =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 10_000 ? v : undefined;

/** Price overrides read back defensively: a row needs an input and an
 *  output rate; anything else malformed is dropped. */
export function parsePrices(raw: unknown): Record<string, ModelPrice> {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return {};
  const out: Record<string, ModelPrice> = {};
  for (const [model, v] of Object.entries(raw)) {
    if (model === "" || model.length > 96 || typeof v !== "object" || v === null) continue;
    const p = v as Record<string, unknown>;
    const input = rate(p.input);
    const output = rate(p.output);
    if (input === undefined || output === undefined) continue;
    const cacheRead = rate(p.cacheRead);
    const cacheWrite = rate(p.cacheWrite);
    out[model] = {
      input,
      output,
      ...(cacheRead !== undefined ? { cacheRead } : {}),
      ...(cacheWrite !== undefined ? { cacheWrite } : {}),
    };
  }
  return out;
}

/** The table in force: the defaults with the saved overrides on top. */
export function effectivePrices(
  overrides: Record<string, ModelPrice>,
): Record<string, ModelPrice> {
  return { ...DEFAULT_PRICES, ...overrides };
}
