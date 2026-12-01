/**
 * JSON with Dates preserved — the wire format of the view routes
 * (app/api/views/**). Pages used to receive their props from server
 * components, where React serializes Date objects faithfully; plain JSON
 * would silently turn them into strings and break every `.getTime()` and
 * `toISOString()` downstream. Dates travel as {"$date": iso} and are
 * revived on the client. Client-safe: no imports.
 */

const DATE_TAG = "$date";

export function encodeView(value: unknown): string {
  return JSON.stringify(value, function (this: Record<string, unknown>, key, v) {
    // `v` is already the result of Date#toJSON; the holder keeps the Date.
    const raw = this[key];
    if (raw instanceof Date) {
      return Number.isNaN(raw.getTime()) ? null : { [DATE_TAG]: raw.toISOString() };
    }
    return v;
  });
}

export function decodeView<T>(text: string): T {
  return JSON.parse(text, (_key, v) => {
    if (
      v !== null &&
      typeof v === "object" &&
      !Array.isArray(v) &&
      Object.keys(v).length === 1 &&
      typeof (v as Record<string, unknown>)[DATE_TAG] === "string"
    ) {
      return new Date((v as Record<string, string>)[DATE_TAG]);
    }
    return v;
  }) as T;
}

/** A view route's success response. */
export function viewResponse(value: unknown): Response {
  return new Response(encodeView(value), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

/** A view route's 404 (the page renders its not-found state). */
export function viewNotFound(): Response {
  return new Response(JSON.stringify({ error: "not_found" }), {
    status: 404,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

/** Strict positive-integer query param; null when absent or invalid. */
export function positiveIntParam(raw: string | null): number | null {
  if (raw === null) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}
