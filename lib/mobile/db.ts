import { Prisma } from "@prisma/client";
import type { prisma as ServerPrisma } from "../db";
import { guardQueryArgs } from "../softDelete";
import { CITIES_URL, cityRowsFromBundle, fetchCitiesBundle } from "./cities";
import { createStoreClient } from "./store/client";
import type { KnownRequestErrorCtor, ValidationErrorCtor } from "./store/errors";
import { nativeSecretStore, type SecretStore } from "../native/secretStore";
import {
  indexedDbAdapter,
  StoreCorruptError,
  StorePersister,
  type PersistenceAdapter,
  type PersistStatus,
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
 *
 * Secret settings (the AI provider key) are kept out of that document when
 * the platform has somewhere better: on Android they live in the Keystore-
 * encrypted secret store, which the phone's cloud backup never copies. The
 * app still reads and writes an ordinary `app_setting` row (lib/appSettings
 * is untouched); this module moves the value in and out underneath.
 */

/** `app_setting` keys whose values are secrets. */
export const SECRET_SETTING_KEYS: readonly string[] = ["llm.apiKey"];

/** Dispatched on `window` with a PersistStatus whenever saving succeeds,
 *  fails or recovers (components/mobile/StorageBanner.tsx listens). */
export const STORAGE_STATUS_EVENT = "astralsync:storage-status";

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
  /** Where secret settings live. Default: the platform's secret store, or
   *  null (they stay in the document) where there is none. */
  secrets?: SecretStore | null;
  onStatus?: (status: PersistStatus) => void;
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
  const win = opts.window === undefined ? (typeof window === "undefined" ? null : window) : opts.window;
  const secrets = opts.secrets === undefined ? nativeSecretStore() : opts.secrets;
  // Secrets the secret store refused: kept in the document after all, so a
  // key is never silently lost.
  const secretFallback = new Set<string>();
  const isSecretRow = (model: string, row: Row) =>
    secrets !== null &&
    model === "AppSetting" &&
    SECRET_SETTING_KEYS.includes(String(row.key)) &&
    !secretFallback.has(String(row.key));

  const persister = new StorePersister(store, opts.adapter ?? indexedDbAdapter(), {
    debounceMs: opts.debounceMs,
    keep: (model, row) =>
      !isSecretRow(model, row) &&
      (model !== "GeoCity" || !bundledCities.has(keyOf(pk.map((f) => row[f])))),
    onStatus: (status) => {
      opts.onStatus?.(status);
      win?.dispatchEvent(new CustomEvent(STORAGE_STATUS_EVENT, { detail: status }));
    },
  });

  // What the secret store holds, as far as this session knows.
  const syncedSecrets = new Map<string, string | null>();
  const settingValue = (key: string): string | null => {
    const row = store.rows("AppSetting").find((r) => r.key === key);
    return row ? String(row.value) : null;
  };

  /** After the document loads: move a secret found inside it (a save from
   *  before secrets were split out) into the secret store, or bring the
   *  stored secret back as the row the app expects. */
  async function hydrateSecrets(): Promise<void> {
    if (!secrets) return;
    for (const key of SECRET_SETTING_KEYS) {
      const inDocument = settingValue(key);
      try {
        if (inDocument !== null) {
          await secrets.set(key, inDocument);
          syncedSecrets.set(key, inDocument);
          // Rewrite the document without it.
          persister.markDirty();
          continue;
        }
        const stored = await secrets.get(key);
        syncedSecrets.set(key, stored);
        if (stored !== null) {
          store.replaceTable("AppSetting", [
            ...store.rows("AppSetting"),
            Object.freeze({ key, value: stored, updatedAt: new Date() }),
          ]);
        }
      } catch (e) {
        console.error(`Secret store unavailable for ${key}`, e);
        secretFallback.add(key);
      }
    }
  }

  /** After a committed write to app_setting: mirror secret rows. */
  function syncSecrets(): void {
    if (!secrets) return;
    for (const key of SECRET_SETTING_KEYS) {
      const value = settingValue(key);
      if (syncedSecrets.get(key) === value) continue;
      syncedSecrets.set(key, value);
      const write = value === null ? secrets.remove(key) : secrets.set(key, value);
      write.then(
        () => {
          if (secretFallback.delete(key)) persister.markDirty();
        },
        (e) => {
          console.error(`Could not store ${key} securely; keeping it with the app data`, e);
          secretFallback.add(key);
          persister.markDirty();
        },
      );
    }
  }
  store.onCommit((models) => {
    if (models.has("AppSetting")) syncSecrets();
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
    init: async () => {
      await persister.load();
      await hydrateSecrets();
    },
    lazyTables,
  });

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

/** Load the saved data now instead of on the first query, so a damaged
 *  save is found at startup. Rejects with StoreCorruptError. */
export async function openMobileDb(): Promise<void> {
  await (instance().prisma as unknown as { $connect: () => Promise<void> }).$connect();
}

export function mobileStoreStatus(): PersistStatus {
  return instance().persister.status;
}

/** The unreadable saved document, when startup found one. */
export function corruptStoreData(): string | null {
  return instance().persister.corruptData;
}

/** Give up on the unreadable document (it stays set aside) and continue
 *  with an empty store. */
export function startEmptyStore(): Promise<void> {
  return instance().persister.startEmpty();
}

export { StoreCorruptError };
