import type { ModelDef } from "./schemaTypes";
import type { Store } from "./store";
import type { Row } from "./values";

/**
 * Whole-store persistence for the offline build: the store is serialized to
 * one JSON document (DateTime columns tagged as `{"$date": ms}` so they
 * survive the trip), written debounced after committed writes and flushed
 * when the page is hidden. The adapter is injectable — IndexedDB on device,
 * an in-memory one in tests.
 *
 * Loading is schema-tolerant so a newer app build can read an older save:
 * unknown models and columns are dropped, missing columns get their
 * `@default` (or null), and DateTime values are revived by schema type.
 */

export interface PersistenceAdapter {
  load(): Promise<string | null>;
  save(data: string): Promise<void>;
}

export const STORE_FORMAT = 1;

interface SavedTable {
  nextId: number;
  rows: Record<string, unknown>[];
}

interface SavedStore {
  format: number;
  savedAt: string;
  tables: Record<string, SavedTable>;
}

/** Which rows a table persists — e.g. never the bundled GeoCity rows. */
export type RowFilter = (model: string, row: Row) => boolean;

function isDateTag(v: unknown): v is { $date: number } {
  return (
    v !== null &&
    typeof v === "object" &&
    Object.keys(v).length === 1 &&
    typeof (v as { $date?: unknown }).$date === "number"
  );
}

export function serializeStore(store: Store, keep?: RowFilter): string {
  const tables: Record<string, SavedTable> = {};
  for (const m of Object.values(store.schema.models)) {
    const dateFields = m.scalars.filter((s) => s.type === "DateTime").map((s) => s.name);
    const rows: Record<string, unknown>[] = [];
    for (const row of store.rows(m.name)) {
      if (keep && !keep(m.name, row)) continue;
      const out: Record<string, unknown> = { ...row };
      for (const f of dateFields) {
        const v = row[f];
        if (v instanceof Date) out[f] = { $date: v.getTime() };
      }
      rows.push(out);
    }
    tables[m.name] = { nextId: store.nextId(m.name), rows };
  }
  const saved: SavedStore = { format: STORE_FORMAT, savedAt: new Date().toISOString(), tables };
  return JSON.stringify(saved);
}

function reviveRow(m: ModelDef, raw: Record<string, unknown>, now: Date): Row {
  const row: Record<string, unknown> = {};
  for (const s of m.scalars) {
    let v = raw[s.name];
    if (v === undefined) {
      const d = s.default;
      if (d?.kind === "value") v = d.value;
      else if (d?.kind === "now" || s.isUpdatedAt) v = new Date(now.getTime());
      else v = null;
    } else if (s.type === "DateTime" && v !== null) {
      v = isDateTag(v) ? new Date(v.$date) : new Date(v as string);
    }
    row[s.name] = v;
  }
  return Object.freeze(row);
}

/** Replace the store's tables with a saved document. Unknown models and
 *  columns are ignored; tables absent from the save are left as they are. */
export function loadSerializedStore(store: Store, data: string): void {
  const saved = JSON.parse(data) as SavedStore;
  if (saved.format !== STORE_FORMAT) {
    throw new Error(`Unsupported store format ${String(saved.format)}`);
  }
  const now = new Date();
  for (const [name, table] of Object.entries(saved.tables ?? {})) {
    const m = store.schema.models[name];
    if (!m) continue;
    store.replaceTable(
      name,
      table.rows.map((r) => reviveRow(m, r, now)),
      table.nextId,
    );
  }
}

export interface PersisterOptions {
  debounceMs?: number;
  /** Row filter applied when saving (keep = true). */
  keep?: RowFilter;
  onError?: (e: unknown) => void;
}

/** Wires a Store to an adapter: load once, save after commits. */
export class StorePersister {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private dirty = false;
  private saving: Promise<void> = Promise.resolve();
  private readonly unsubscribe: () => void;

  constructor(
    private readonly store: Store,
    private readonly adapter: PersistenceAdapter,
    private readonly opts: PersisterOptions = {},
  ) {
    this.unsubscribe = store.onCommit(() => this.markDirty());
  }

  async load(): Promise<void> {
    const data = await this.adapter.load();
    if (data) loadSerializedStore(this.store, data);
  }

  markDirty(): void {
    this.dirty = true;
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.flush();
    }, this.opts.debounceMs ?? 300);
  }

  /** Write now if anything changed since the last save. Only committed
   *  state is ever written: an open transaction's scope is never saved. */
  flush(): Promise<void> {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.saving = this.saving.then(async () => {
      if (!this.dirty) return;
      if (this.store.inScope) {
        // A transaction is open; its commit marks the store dirty again.
        return;
      }
      this.dirty = false;
      try {
        await this.adapter.save(serializeStore(this.store, this.opts.keep));
      } catch (e) {
        this.dirty = true;
        (this.opts.onError ?? console.error)(e);
      }
    });
    return this.saving;
  }

  /** Flush when the page is hidden or unloaded, and ask the browser not to
   *  evict the origin's storage. */
  attach(win: Window): () => void {
    const onHide = () => {
      if (win.document.visibilityState === "hidden") void this.flush();
    };
    const onPageHide = () => void this.flush();
    win.document.addEventListener("visibilitychange", onHide);
    win.addEventListener("pagehide", onPageHide);
    void win.navigator.storage?.persist?.().catch(() => false);
    return () => {
      win.document.removeEventListener("visibilitychange", onHide);
      win.removeEventListener("pagehide", onPageHide);
    };
  }

  dispose(): void {
    this.unsubscribe();
    if (this.timer !== null) clearTimeout(this.timer);
  }
}

/** In-memory adapter (tests; also a fallback when IndexedDB is missing). */
export function memoryAdapter(initial: string | null = null): PersistenceAdapter & {
  data: string | null;
  saves: number;
} {
  const a = {
    data: initial,
    saves: 0,
    async load() {
      return a.data;
    },
    async save(data: string) {
      a.data = data;
      a.saves++;
    },
  };
  return a;
}

/** IndexedDB adapter: one object store, one key holding the document. */
export function indexedDbAdapter(
  opts: { dbName?: string; storeName?: string; key?: string; factory?: IDBFactory } = {},
): PersistenceAdapter {
  const dbName = opts.dbName ?? "astralsync";
  const storeName = opts.storeName ?? "store";
  const key = opts.key ?? "snapshot";
  let dbPromise: Promise<IDBDatabase> | null = null;

  const open = () => {
    dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
      const factory = opts.factory ?? globalThis.indexedDB;
      if (!factory) {
        reject(new Error("IndexedDB is unavailable"));
        return;
      }
      const req = factory.open(dbName, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(storeName)) {
          req.result.createObjectStore(storeName);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    }).catch((e) => {
      dbPromise = null;
      throw e;
    });
    return dbPromise;
  };

  const request = <T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) =>
    open().then(
      (db) =>
        new Promise<T>((resolve, reject) => {
          const tx = db.transaction(storeName, mode);
          const req = fn(tx.objectStore(storeName));
          tx.oncomplete = () => resolve(req.result);
          tx.onerror = () => reject(tx.error ?? req.error);
          tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
        }),
    );

  return {
    async load() {
      const v = await request<unknown>("readonly", (s) => s.get(key));
      return typeof v === "string" ? v : null;
    },
    async save(data: string) {
      await request("readwrite", (s) => s.put(data, key));
    },
  };
}
