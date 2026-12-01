import { registerCityTimezones } from "./tz";
import type { Row } from "./store/values";

/**
 * The GeoNames cities bundle (public/data/cities.json, written by
 * scripts/build-mobile-data.mts): ~30k cities15000 rows as compact tuples,
 * each with its IANA zone precomputed by geo-tz at build time. Loaded into
 * the store's GeoCity table on first use and never persisted — only rows
 * the app itself adds (an import's unknown birth city) are saved.
 */

export const CITY_COLUMNS = [
  "geonameId",
  "name",
  "asciiName",
  "countryCode",
  "admin1",
  "lat",
  "lng",
  "population",
  "tz",
] as const;

export type CityTuple = [
  geonameId: number,
  name: string,
  asciiName: string,
  countryCode: string,
  admin1: string | null,
  lat: number,
  lng: number,
  population: number,
  tz: string,
];

export interface CitiesBundle {
  format: 1;
  /** Where the rows came from ("geonames:cities15000", "mysql"). */
  source: string;
  columns: typeof CITY_COLUMNS;
  rows: CityTuple[];
}

export const CITIES_URL = "/data/cities.json";

/** Bundle → GeoCity rows (and register their zones with lib/mobile/tz). */
export function cityRowsFromBundle(bundle: CitiesBundle): Row[] {
  if (bundle.format !== 1) throw new Error(`Unsupported cities bundle format ${bundle.format}`);
  const rows: Row[] = [];
  const zones: Array<[number, number, string]> = [];
  for (const [geonameId, name, asciiName, countryCode, admin1, lat, lng, population, tz] of bundle.rows) {
    rows.push(
      Object.freeze({ geonameId, name, asciiName, countryCode, admin1, lat, lng, population }),
    );
    zones.push([lat, lng, tz]);
  }
  registerCityTimezones(zones);
  return rows;
}

export async function fetchCitiesBundle(
  url: string = CITIES_URL,
  fetchImpl: typeof fetch = globalThis.fetch.bind(globalThis),
): Promise<CitiesBundle> {
  const res = await fetchImpl(url);
  if (!res.ok) throw new Error(`Cities bundle ${url}: HTTP ${res.status}`);
  return (await res.json()) as CitiesBundle;
}
