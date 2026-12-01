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
 *
 * Everything the user has lives in that one document, so it is guarded:
 *  - the document a session started from is kept as the "previous" save
 *    the first time the session writes a new one;
 *  - a document that cannot be read is set aside (never overwritten), the
 *    previous save is tried, and with neither the persister refuses to save
 *    until the user decides (`StoreCorruptError`, `startEmpty`);
 *  - a failed write is reported (`onStatus`) and retried with backoff
 *    instead of only being logged.
 */

export interface PersistenceAdapter {
  /** `slot` names a second document beside the main one. */
  load(slot?: string): Promise<string | null>;
  save(data: string, slot?: string): Promise<void>;
}

/** The document the last session started from. */
export const PREVIOUS_SLOT = "prev";
/** A document that could not be read, kept for export. */
export const CORRUPT_SLOT = "corrupt";

export const STORE_FORMAT = 1;

/** Delay between a committed write and its save. */
export const DEFAULT_DEBOUNCE_MS = 40;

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

/** The saved document cannot be read and there is no previous save to fall
 *  back on. `raw` is the document as found, for the user to export. */
export class StoreCorruptError extends Error {
  constructor(
    readonly raw: string,
    cause: unknown,
  ) {
    super("The saved data on this device could not be read");
    this.name = "StoreCorruptError";
    this.cause = cause;
  }
}

/** What the persister last did — for a "saved 14:02 · 1.2 MB" line and the
 *  "changes aren't being saved" banner. */
export interface PersistStatus {
  /** Writes are failing; the store is ahead of what is on disk. */
  failing: boolean;
  /** Saving is refused: the document on disk is unreadable. */
  blocked: boolean;
  /** This session started from the previous save because the latest one
   *  was unreadable. */
  recovered: boolean;
  lastSavedAt: Date | null;
  /** Size of the last document written or loaded, in characters. */
  lastSize: number | null;
}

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
 *  columns are ignored; tables absent from the save are left as they are.
 *  All or nothing: a document that turns out malformed part-way through
 *  throws before the store is touched. */
export function loadSerializedStore(store: Store, data: string): void {
  const saved = JSON.parse(data) as SavedStore | null;
  if (saved === null || typeof saved !== "object") {
    throw new Error("The saved store is not a document");
  }
  if (saved.format !== STORE_FORMAT) {
    throw new Error(`Unsupported store format ${String(saved.format)}`);
  }
  const now = new Date();
  const revived: Array<{ name: string; rows: Row[]; nextId: number }> = [];
  for (const [name, table] of Object.entries(saved.tables ?? {})) {
    const m = store.schema.models[name];
    if (!m) continue;
    if (table === null || typeof table !== "object" || !Array.isArray(table.rows)) {
      throw new Error(`The saved ${name} table is malformed`);
    }
    revived.push({
      name,
      rows: table.rows.map((r) => {
        if (r === null || typeof r !== "object") {
          throw new Error(`The saved ${name} table holds a malformed row`);
        }
        return reviveRow(m, r, now);
      }),
      nextId: table.nextId,
    });
  }
  for (const t of revived) store.replaceTable(t.name, t.rows, t.nextId);
}

export interface PersisterOptions {
  debounceMs?: number;
  /** Row filter applied when saving (keep = true). */
  keep?: RowFilter;
  onError?: (e: unknown) => void;
  /** Called whenever the status changes (a save, a failure, a recovery). */
  onStatus?: (status: PersistStatus) => void;
  /** First retry delay after a failed write; doubles up to `retryMaxMs`.
   *  0 disables retries (tests). Default 1000. */
  retryBaseMs?: number;
  retryMaxMs?: number;
}

/** Wires a Store to an adapter: load once, save after commits. */
export class StorePersister {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private dirty = false;
  private saving: Promise<void> = Promise.resolve();
  private readonly unsubscribe: () => void;
  /** The document this session started from, until it has been rotated
   *  into the previous slot. */
  private startedFrom: string | null = null;
  private corruptRaw: string | null = null;
  private failures = 0;
  private state: PersistStatus = {
    failing: false,
    blocked: false,
    recovered: false,
    lastSavedAt: null,
    lastSize: null,
  };

  constructor(
    private readonly store: Store,
    private readonly adapter: PersistenceAdapter,
    private readonly opts: PersisterOptions = {},
  ) {
    this.unsubscribe = store.onCommit(() => this.markDirty());
  }

  get status(): PersistStatus {
    return { ...this.state };
  }

  /** The unreadable document, while saving is blocked on it. */
  get corruptData(): string | null {
    return this.corruptRaw;
  }

  private setStatus(patch: Partial<PersistStatus>): void {
    this.state = { ...this.state, ...patch };
    this.opts.onStatus?.(this.status);
  }

  async load(): Promise<void> {
    if (this.corruptRaw !== null) {
      // Still undecided: every caller gets the same answer.
      throw new StoreCorruptError(this.corruptRaw, null);
    }
    const data = await this.adapter.load();
    if (!data) return;
    let failure: unknown;
    try {
      loadSerializedStore(this.store, data);
      this.startedFrom = data;
      this.setStatus({ lastSize: data.length });
      return;
    } catch (e) {
      failure = e;
    }
    // Unreadable. Set it aside before anything can overwrite it, then try
    // the save the previous session started from.
    await this.adapter.save(data, CORRUPT_SLOT).catch(() => undefined);
    const previous = await this.adapter.load(PREVIOUS_SLOT).catch(() => null);
    if (previous) {
      try {
        loadSerializedStore(this.store, previous);
        this.setStatus({ recovered: true, lastSize: previous.length });
        // Replace the unreadable main document with what was recovered.
        this.markDirty();
        return;
      } catch {
        // Both are unreadable — fall through.
      }
    }
    this.corruptRaw = data;
    this.setStatus({ blocked: true });
    throw new StoreCorruptError(data, failure);
  }

  /** The user's decision after a StoreCorruptError: continue with an empty
   *  store. The unreadable document stays in its own slot. */
  async startEmpty(): Promise<void> {
    this.corruptRaw = null;
    this.startedFrom = null;
    this.setStatus({ blocked: false });
    this.dirty = true;
    await this.flush();
  }

  markDirty(): void {
    this.dirty = true;
    // Long enough to fold one request's handful of writes into a single
    // save, short enough that closing the app right after a change (or a
    // reload) finds it already on disk — at 300 ms a change made just
    // before a reload was lost.
    this.schedule(this.opts.debounceMs ?? DEFAULT_DEBOUNCE_MS);
  }

  private schedule(ms: number): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.flush();
    }, ms);
  }

  /** Write now if anything changed since the last save. Only committed
   *  state is ever written: an open transaction's scope is never saved. */
  flush(): Promise<void> {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.saving = this.saving.then(async () => {
      if (!this.dirty || this.state.blocked) return;
      if (this.store.inScope) {
        // A transaction is open; its commit marks the store dirty again.
        return;
      }
      this.dirty = false;
      try {
        if (this.startedFrom !== null) {
          // First write of the session: what we started from becomes the
          // fallback, so one bad write can never leave nothing readable.
          await this.adapter.save(this.startedFrom, PREVIOUS_SLOT);
          this.startedFrom = null;
        }
        const data = serializeStore(this.store, this.opts.keep);
        await this.adapter.save(data);
        this.failures = 0;
        this.setStatus({ failing: false, lastSavedAt: new Date(), lastSize: data.length });
      } catch (e) {
        this.dirty = true;
        this.failures++;
        (this.opts.onError ?? console.error)(e);
        this.setStatus({ failing: true });
        const base = this.opts.retryBaseMs ?? 1000;
        if (base > 0) {
          const max = this.opts.retryMaxMs ?? 30_000;
          this.schedule(Math.min(max, base * 2 ** (this.failures - 1)));
        }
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

/** In-memory adapter (tests; also a fallback when IndexedDB is missing).
 *  `data` and `saves` describe the main document; other slots are in
 *  `slots`. */
export function memoryAdapter(initial: string | null = null): PersistenceAdapter & {
  data: string | null;
  saves: number;
  slots: Map<string, string>;
} {
  const a = {
    data: initial,
    saves: 0,
    slots: new Map<string, string>(),
    async load(slot?: string) {
      return slot ? (a.slots.get(slot) ?? null) : a.data;
    },
    async save(data: string, slot?: string) {
      if (slot) {
        a.slots.set(slot, data);
        return;
      }
      a.data = data;
      a.saves++;
    },
  };
  return a;
}

/** IndexedDB adapter: one object store; the main document under `key`,
 *  each slot under `key.slot`. */
export function indexedDbAdapter(
  opts: { dbName?: string; storeName?: string; key?: string; factory?: IDBFactory } = {},
): PersistenceAdapter {
  const dbName = opts.dbName ?? "astralsync";
  const storeName = opts.storeName ?? "store";
  const key = opts.key ?? "snapshot";
  const keyFor = (slot?: string) => (slot ? `${key}.${slot}` : key);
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
    async load(slot?: string) {
      const v = await request<unknown>("readonly", (s) => s.get(keyFor(slot)));
      return typeof v === "string" ? v : null;
    },
    async save(data: string, slot?: string) {
      await request("readwrite", (s) => s.put(data, keyFor(slot)));
    },
  };
}
