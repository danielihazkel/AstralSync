import { Prisma } from "@prisma/client";
import type { prisma as ServerPrisma } from "../db";
import { guardQueryArgs } from "../softDelete";
import { CITIES_URL, cityRowsFromBundle, fetchCitiesBundle } from "./cities";
import { createStoreClient } from "./store/client";
import type { KnownRequestErrorCtor, ValidationErrorCtor } from "./store/errors";
import {
  indexedDbAdapter,
  StorePersister,
  type PersistenceAdapter,
} from "./store/persistence";
import { storeSchema } from "./store/schema.generated";
import { Store } from "./store/store";
import { keyOf, type Row } from "./store/values";

/**
 * `@/lib/db` for the offline build: the same `prisma` export, backed by the
 * on-device store instead of MySQL. Wrapped with the very same write-once
 * guard and soft-delete narrowing as the server client (guardQueryArgs in
 * lib/softDelete.ts), persisted to IndexedDB, with the GeoNames cities
 * loaded read-only from the bundle on first use.
 */

export type AppPrismaClient = typeof ServerPrisma;

export interface MobileDbOptions {
  adapter?: PersistenceAdapter;
  /** Loads the read-only GeoCity rows. Default: fetch /data/cities.json. */
  loadCities?: () => Promise<Row[]>;
  /** Attach page-lifecycle flushes (default: when `window` exists). */
  window?: Window | null;
  debounceMs?: number;
  /** Error classes; default: whatever `@prisma/client` resolves to (the
   *  shim on device, the real classes under Node). */
  KnownRequestError?: KnownRequestErrorCtor;
  ValidationError?: ValidationErrorCtor;
  now?: () => Date;
}

export interface MobileDb {
  prisma: AppPrismaClient;
  store: Store;
  persister: StorePersister;
}

export function createMobileDb(opts: MobileDbOptions = {}): MobileDb {
  const store = new Store({
    schema: storeSchema,
    KnownRequestError:
      opts.KnownRequestError ??
      (Prisma.PrismaClientKnownRequestError as unknown as KnownRequestErrorCtor),
    ValidationError:
      opts.ValidationError ??
      (Prisma.PrismaClientValidationError as unknown as ValidationErrorCtor),
    now: opts.now,
  });

  // Bundled cities are never written to storage; app-added ones are.
  const geo = storeSchema.models.GeoCity;
  const pk = geo?.uniques[0]?.fields ?? [];
  const bundledCities = new Set<string>();
  const persister = new StorePersister(store, opts.adapter ?? indexedDbAdapter(), {
    debounceMs: opts.debounceMs,
    keep: (model, row) =>
      model !== "GeoCity" || !bundledCities.has(keyOf(pk.map((f) => row[f]))),
  });

  const loadCities =
    opts.loadCities ?? (async () => cityRowsFromBundle(await fetchCitiesBundle(CITIES_URL)));

  const lazyTables: Record<string, () => Promise<void>> = {};
  if (geo) {
    lazyTables.GeoCity = async () => {
      const base = await loadCities();
      for (const r of base) bundledCities.add(keyOf(pk.map((f) => r[f])));
      // Persisted, app-added rows win over (and survive) the bundle.
      const added = store.rows("GeoCity");
      const addedKeys = new Set(added.map((r) => keyOf(pk.map((f) => r[f]))));
      store.replaceTable("GeoCity", [
        ...base.filter((r) => !addedKeys.has(keyOf(pk.map((f) => r[f])))),
        ...added,
      ]);
    };
  }

  const client = createStoreClient(store, {
    middleware: guardQueryArgs,
    init: () => persister.load(),
    lazyTables,
  });

  const win = opts.window === undefined ? (typeof window === "undefined" ? null : window) : opts.window;
  if (win) persister.attach(win);

  return { prisma: client as unknown as AppPrismaClient, store, persister };
}

// One store per page, surviving dev-mode hot reload like lib/db.ts.
const globalForStore = globalThis as unknown as { astralMobileDb?: MobileDb };

function instance(): MobileDb {
  globalForStore.astralMobileDb ??= createMobileDb();
  return globalForStore.astralMobileDb;
}

/** Created on first property access, so merely importing this module (e.g.
 *  during a static prerender) touches neither IndexedDB nor the network. */
export const prisma: AppPrismaClient = new Proxy({} as AppPrismaClient, {
  get(_target, prop) {
    return Reflect.get(instance().prisma as object, prop);
  },
});

/** Write pending changes now (e.g. before an app backgrounding hook). */
export function flushMobileDb(): Promise<void> {
  return instance().persister.flush();
}
