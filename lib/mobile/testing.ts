import { CITY_COLUMNS, cityRowsFromBundle, type CitiesBundle } from "./cities";
import { createMobileDb, type MobileDb } from "./db";
import { memoryAdapter, type PersistenceAdapter } from "./store/persistence";

/**
 * Test harness: the real mobile `@/lib/db` (store + soft-delete/write-once
 * guard + persistence) over an in-memory adapter and a small cities bundle.
 * Used by the contract tests through `vi.mock("@/lib/db")`.
 */

export const TEST_CITIES: CitiesBundle = {
  format: 1,
  source: "test",
  columns: CITY_COLUMNS,
  rows: [
    [293397, "Tel Aviv", "Tel Aviv", "IL", "05", 32.08088, 34.78057, 432892, "Asia/Jerusalem"],
    [2643743, "London", "London", "GB", "ENG", 51.50853, -0.12574, 8961989, "Europe/London"],
    [3448439, "São Paulo", "Sao Paulo", "BR", "27", -23.5475, -46.63611, 10021295, "America/Sao_Paulo"],
    [3094802, "Kraków", "Krakow", "PL", "77", 50.06143, 19.93658, 755050, "Europe/Warsaw"],
    [5128581, "New York City", "New York City", "US", "NY", 40.71427, -74.00597, 8804190, "America/New_York"],
    [5101798, "Newark", "Newark", "US", "NJ", 40.73566, -74.17237, 281944, "America/New_York"],
    [6167865, "Toronto", "Toronto", "CA", "08", 43.70011, -79.4163, 2600000, "America/Toronto"],
  ],
};

export interface TestDb extends MobileDb {
  adapter: PersistenceAdapter & { data: string | null; saves: number };
}

export function createTestDb(
  opts: { adapter?: TestDb["adapter"]; cities?: CitiesBundle; now?: () => Date } = {},
): TestDb {
  const adapter = opts.adapter ?? memoryAdapter();
  const db = createMobileDb({
    adapter,
    loadCities: async () => cityRowsFromBundle(opts.cities ?? TEST_CITIES),
    window: null,
    debounceMs: 0,
    now: opts.now,
  });
  return { ...db, adapter };
}
