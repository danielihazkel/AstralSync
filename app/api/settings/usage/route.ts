import { NextRequest, NextResponse } from "next/server";
import {
  clearUsageLedger,
  loadPriceOverrides,
  loadUsageLedger,
  savePriceOverrides,
} from "@/lib/appSettings";
import { DEFAULT_PRICES, PRICES_AS_OF, parsePrices } from "@/lib/llmPrices";

const NO_STORE = { "Cache-Control": "no-store" };

/** The AI usage ledger and the price table its cost estimate uses. */
export async function GET() {
  const [ledger, overrides] = await Promise.all([loadUsageLedger(), loadPriceOverrides()]);
  return NextResponse.json(
    { ledger, overrides, defaults: DEFAULT_PRICES, pricesAsOf: PRICES_AS_OF },
    { headers: NO_STORE },
  );
}

/** Replace the saved price overrides: `{ prices: { [model]: { input, output } } }`. */
export async function PUT(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { prices?: unknown } | null;
  if (!body || typeof body.prices !== "object" || body.prices === null) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }
  const prices = parsePrices(body.prices);
  await savePriceOverrides(prices);
  return NextResponse.json({ overrides: prices });
}

/** Forget the tallies (the price table stays). */
export async function DELETE() {
  await clearUsageLedger();
  return NextResponse.json({ cleared: true });
}
