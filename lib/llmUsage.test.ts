import { describe, expect, it } from "vitest";
import { DEFAULT_PRICES, costOf, effectivePrices, parsePrices } from "./llmPrices";
import {
  USAGE_MONTHS_KEPT,
  addUsage,
  monthKey,
  monthRows,
  parseLedger,
  totalsOf,
  type UsageLedger,
} from "./llmUsage";

const DEC = new Date(2026, 11, 1, 9, 0);

describe("addUsage", () => {
  it("adds a reply to its month, feature and model", () => {
    let ledger: UsageLedger = {};
    ledger = addUsage(
      ledger,
      { provider: "anthropic", model: "claude-opus-5-5", kind: "stream", feature: "reading", input: 3000, output: 900 },
      DEC,
    );
    ledger = addUsage(
      ledger,
      { provider: "anthropic", model: "claude-opus-5-5", kind: "stream", feature: "reading", input: 1000, output: 100, cacheRead: 2000 },
      DEC,
    );
    expect(ledger["2026-12"]["reading|claude-opus-5-5"]).toEqual({
      calls: 2,
      input: 4000,
      output: 1000,
      cacheRead: 2000,
      cacheWrite: 0,
    });
  });

  it("files an unknown or missing feature under other, and ignores junk counts", () => {
    const ledger = addUsage(
      {},
      { provider: "api", model: "m", kind: "generate", feature: "nope", input: Number.NaN, output: -5 },
      DEC,
    );
    expect(ledger["2026-12"]["other|m"]).toEqual({
      calls: 1,
      input: 0,
      output: 0,
      cacheRead: 0,
      cacheWrite: 0,
    });
  });

  it("does not mutate the ledger it was given", () => {
    const before: UsageLedger = {};
    addUsage(before, { provider: "p", model: "m", kind: "chat", feature: "chat", input: 1 }, DEC);
    expect(before).toEqual({});
  });

  it("keeps a year of months and drops the oldest", () => {
    let ledger: UsageLedger = {};
    for (let i = 0; i < USAGE_MONTHS_KEPT + 3; i += 1) {
      ledger = addUsage(
        ledger,
        { provider: "p", model: "m", kind: "chat", feature: "chat", input: 1 },
        new Date(2025, i, 15),
      );
    }
    const months = Object.keys(ledger).sort();
    expect(months).toHaveLength(USAGE_MONTHS_KEPT);
    expect(months[0]).toBe("2025-04");
    expect(months[months.length - 1]).toBe(monthKey(new Date(2026, 2, 15)));
  });
});

describe("parseLedger", () => {
  it("keeps what is well formed and drops the rest", () => {
    expect(
      parseLedger({
        "2026-12": { "chat|m": { calls: 2, input: 10, output: "x" }, bad: { calls: 1 } },
        nonsense: { "chat|m": { calls: 1 } },
        "2026-11": "no",
      }),
    ).toEqual({
      "2026-12": { "chat|m": { calls: 2, input: 10, output: 0, cacheRead: 0, cacheWrite: 0 } },
    });
    expect(parseLedger(null)).toEqual({});
    expect(parseLedger([1, 2])).toEqual({});
  });
});

describe("monthRows and totalsOf", () => {
  const ledger: UsageLedger = {
    "2026-12": {
      "reading|claude-opus-5-5": { calls: 1, input: 1_000_000, output: 100_000, cacheRead: 0, cacheWrite: 0 },
      "chat|claude-haiku-5-5": { calls: 4, input: 2_000_000, output: 400_000, cacheRead: 1_000_000, cacheWrite: 0 },
      "forecast|local-model": { calls: 3, input: 500, output: 900, cacheRead: 0, cacheWrite: 0 },
    },
  };

  it("prices each row and sorts the dearest first, unpriced last", () => {
    const rows = monthRows(ledger, "2026-12", DEFAULT_PRICES);
    expect(rows.map((r) => r.feature)).toEqual(["reading", "chat", "forecast"]);
    // 1M in at $4 + 100K out at $20 per million.
    expect(rows[0].cost).toBeCloseTo(6, 6);
    // 2M at $0.10 + 400K at $0.50 + 1M cache reads at $0.01.
    expect(rows[1].cost).toBeCloseTo(0.41, 6);
    expect(rows[2].cost).toBeNull();
  });

  it("totals the tokens and flags a cost that leaves rows out", () => {
    const totals = totalsOf(monthRows(ledger, "2026-12", DEFAULT_PRICES));
    expect(totals.calls).toBe(8);
    expect(totals.output).toBe(500_900);
    expect(totals.cost).toBeCloseTo(6.41, 6);
    expect(totals.partial).toBe(true);
    expect(totalsOf(monthRows(ledger, "2026-11", DEFAULT_PRICES))).toMatchObject({
      calls: 0,
      cost: 0,
      partial: false,
    });
  });
});

describe("prices", () => {
  it("falls back to the input rate for cache tokens without their own", () => {
    expect(
      costOf({ input: 0, output: 0, cacheRead: 1_000_000, cacheWrite: 1_000_000 }, { input: 3, output: 9 }),
    ).toBeCloseTo(6, 9);
  });

  it("reads overrides defensively and lays them over the defaults", () => {
    const overrides = parsePrices({
      "gpt-x": { input: 1.5, output: 6 },
      "claude-opus-5-5": { input: 3, output: 15, cacheRead: 0.3 },
      broken: { input: -1, output: 2 },
      alsoBroken: "x",
    });
    expect(Object.keys(overrides).sort()).toEqual(["claude-opus-5-5", "gpt-x"]);
    const table = effectivePrices(overrides);
    expect(table["claude-opus-5-5"]).toEqual({ input: 3, output: 15, cacheRead: 0.3 });
    expect(table["claude-sonnet-5-5"]).toEqual(DEFAULT_PRICES["claude-sonnet-5-5"]);
    expect(table["gpt-x"].output).toBe(6);
  });
});
