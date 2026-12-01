import tzLookup from "@photostructure/tz-lookup";

/**
 * Offline-build stand-in for lib/tz.ts (the mobile build aliases `@/lib/tz`
 * here): geo-tz reads ~MBs of boundary data from node_modules at runtime and
 * cannot ship in a static bundle. Same exports, two sources:
 *
 *  - GeoNames cities carry an IANA zone precomputed with geo-tz at build
 *    time (scripts/build-mobile-data.mts); lib/mobile/cities.ts registers
 *    them here, so city results match the server build exactly;
 *  - any other coordinates (manual location, relocation, the map) fall back
 *    to @photostructure/tz-lookup, a ~70 kB offline lookup.
 */

const cityZones = new Map<string, string>();

function coordKey(lat: number, lng: number): string {
  return `${lat},${lng}`;
}

/** Remember precomputed zones for exact city coordinates. */
export function registerCityTimezones(
  entries: Iterable<readonly [lat: number, lng: number, tz: string]>,
): void {
  for (const [lat, lng, tz] of entries) cityZones.set(coordKey(lat, lng), tz);
}

/** IANA timezone for coordinates, resolved fully offline. */
export function timezoneFor(lat: number, lng: number): string {
  const known = cityZones.get(coordKey(lat, lng));
  if (known) return known;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw new Error(`No timezone found for ${lat}, ${lng}`);
  }
  try {
    return tzLookup(lat, lng);
  } catch {
    throw new Error(`No timezone found for ${lat}, ${lng}`);
  }
}

// Relative on purpose: `@/lib/tz` itself is aliased to this module.
export { isValidTimeZone } from "../tzValidate";
export * from "../wallTime";
