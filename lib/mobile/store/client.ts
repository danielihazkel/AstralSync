import { isPlainObject } from "./values";
import { READ_OPERATIONS, WRITE_OPERATIONS, type Store } from "./store";

/**
 * The Prisma-client-shaped surface over a Store: model delegates
 * (`client.profile.findMany(...)`), lazy PrismaPromise-like results,
 * interactive and array `$transaction`, and `$queryRaw`/`$executeRaw` as
 * no-ops (the only raw query the app issues is MySQL row locking, which a
 * single-threaded in-memory store has no use for).
 *
 * Concurrency model: query evaluation is synchronous, so each statement is
 * atomic by construction. Interactive transactions run one at a time (a
 * queue); a write outside a transaction waits for the open one to finish so
 * a rollback never swallows it. Reads never wait (read-uncommitted).
 */

export type QueryMiddleware = (model: string, operation: string, args: unknown) => unknown;

export interface StoreClientOptions {
  /** Applied to every model operation before it runs, top-level and inside
   *  transactions — the Prisma `$allOperations` query extension equivalent. */
  middleware?: QueryMiddleware;
  /** Awaited before the first operation (load persisted state). */
  init?: () => Promise<void>;
  /** Tables filled on first use (read-only bundles such as GeoCity). */
  lazyTables?: Record<string, () => Promise<void>>;
  /** Max wait for an open transaction before a write gives up. */
  transactionWaitMs?: number;
}

const OPERATIONS = [
  "findUnique",
  "findUniqueOrThrow",
  "findFirst",
  "findFirstOrThrow",
  "findMany",
  "count",
  "create",
  "createMany",
  "update",
  "updateMany",
  "upsert",
  "delete",
  "deleteMany",
  "aggregate",
  "groupBy",
  "createManyAndReturn",
  "updateManyAndReturn",
] as const;

const RUN = Symbol("storeRun");

interface RunContext {
  inTx: boolean;
}

/** A lazy thenable like PrismaPromise: nothing runs until it is awaited
 *  (or handed to an array `$transaction`, which runs it inside the tx). */
class StorePromise<T> implements PromiseLike<T> {
  private started: Promise<T> | null = null;
  readonly [RUN]: (ctx: RunContext) => Promise<T>;
  private readonly ctx: RunContext;

  constructor(runner: (ctx: RunContext) => Promise<T>, ctx: RunContext) {
    this[RUN] = runner;
    this.ctx = ctx;
  }

  private start(): Promise<T> {
    this.started ??= this[RUN](this.ctx);
    return this.started;
  }

  then<A = T, B = never>(
    onfulfilled?: ((value: T) => A | PromiseLike<A>) | null,
    onrejected?: ((reason: unknown) => B | PromiseLike<B>) | null,
  ): Promise<A | B> {
    return this.start().then(onfulfilled, onrejected);
  }

  catch<B = never>(onrejected?: ((reason: unknown) => B | PromiseLike<B>) | null) {
    return this.start().catch(onrejected);
  }

  finally(onfinally?: (() => void) | null) {
    return this.start().finally(onfinally);
  }

  get [Symbol.toStringTag]() {
    return "PrismaPromise";
  }
}

export interface StoreClientHandle {
  /** The underlying store (tests, persistence). */
  $store: Store;
}

class Coordinator {
  private queue: Promise<unknown> = Promise.resolve();
  private open = 0;
  private initPromise: Promise<void> | null = null;
  private readonly lazyLoaded = new Map<string, Promise<void>>();

  constructor(
    readonly store: Store,
    readonly opts: StoreClientOptions,
  ) {}

  init(): Promise<void> {
    this.initPromise ??= (this.opts.init?.() ?? Promise.resolve()).catch((e) => {
      this.initPromise = null;
      throw e;
    });
    return this.initPromise;
  }

  /** Load every lazy table the operation can reach. */
  async prepare(model: string, operation: string, args: unknown): Promise<void> {
    await this.init();
    const lazy = this.opts.lazyTables;
    if (!lazy) return;
    const needed = new Set<string>();
    this.reach(model, args, operation, needed, 0);
    await Promise.all(
      [...needed]
        .filter((t) => lazy[t])
        .map((t) => {
          let p = this.lazyLoaded.get(t);
          if (!p) {
            p = lazy[t]().catch((e) => {
              this.lazyLoaded.delete(t);
              throw e;
            });
            this.lazyLoaded.set(t, p);
          }
          return p;
        }),
    );
  }

  /** Models an operation touches: the model itself, relations named in
   *  where/include/select (recursively), FK targets of writes, and every
   *  model a delete can cascade into. */
  private reach(model: string, args: unknown, op: string, out: Set<string>, depth: number) {
    out.add(model);
    if (depth > 8) return;
    const m = this.store.schema.models[model];
    if (!m) return;
    if (WRITE_OPERATIONS.has(op) && op !== "delete" && op !== "deleteMany") {
      for (const r of m.relations) if (r.fromFields.length > 0) out.add(r.type);
    }
    if (op === "delete" || op === "deleteMany" || op === "upsert") {
      for (const child of Object.values(this.store.schema.models)) {
        for (const r of child.relations) {
          if (r.type === model && r.fromFields.length > 0 && !out.has(child.name)) {
            this.reach(child.name, undefined, "delete", out, depth + 1);
          }
        }
      }
    }
    const walk = (node: unknown, current: string) => {
      if (Array.isArray(node)) {
        for (const n of node) walk(n, current);
        return;
      }
      if (!isPlainObject(node)) return;
      const cm = this.store.schema.models[current];
      for (const [k, v] of Object.entries(node)) {
        const rel = cm?.relations.find((r) => r.name === k);
        if (rel) {
          out.add(rel.type);
          walk(v, rel.type);
        } else {
          walk(v, current);
        }
      }
    };
    walk(args, model);
  }

  async waitForTransactions(): Promise<void> {
    if (this.open === 0) return;
    const limit = this.opts.transactionWaitMs ?? 10_000;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () =>
          reject(
            new Error(
              "Timed out waiting for an open transaction — is a top-level client write running inside $transaction? Use the tx client.",
            ),
          ),
        limit,
      );
    });
    try {
      while (this.open > 0) await Promise.race([this.queue, timeout]);
    } finally {
      clearTimeout(timer);
    }
  }

  exclusive<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.queue.then(async () => {
      await this.init();
      this.open++;
      this.store.begin();
      try {
        const out = await fn();
        this.store.commit();
        return out;
      } catch (e) {
        this.store.rollback();
        throw e;
      } finally {
        this.open--;
      }
    });
    this.queue = run.catch(() => undefined);
    return run;
  }
}

function buildClient(co: Coordinator, inTx: boolean): Record<string | symbol, unknown> {
  const { store, opts } = co;
  const run =
    (model: string, operation: string, args: unknown) =>
    async (ctx: RunContext): Promise<unknown> => {
      const finalArgs = opts.middleware ? opts.middleware(model, operation, args) : args;
      await co.prepare(model, operation, finalArgs);
      if (WRITE_OPERATIONS.has(operation) && !ctx.inTx) await co.waitForTransactions();
      if (!READ_OPERATIONS.has(operation) && !WRITE_OPERATIONS.has(operation)) {
        throw store.validationError(`${model}.${operation} is not supported by the on-device store`);
      }
      return store.execute(model, operation, finalArgs);
    };

  const client: Record<string | symbol, unknown> = {};
  for (const m of Object.values(store.schema.models)) {
    const delegate: Record<string, unknown> = {};
    for (const op of OPERATIONS) {
      delegate[op] = (args?: unknown) => new StorePromise(run(m.name, op, args), { inTx });
    }
    client[m.delegate] = delegate;
  }

  const raw = (result: unknown) => () => new StorePromise(async () => result, { inTx });
  client.$queryRaw = raw([]);
  client.$queryRawUnsafe = raw([]);
  client.$executeRaw = raw(0);
  client.$executeRawUnsafe = raw(0);
  client.$store = store;

  if (!inTx) {
    const txClient = buildClient(co, true);
    client.$transaction = (arg: unknown) => {
      if (typeof arg === "function") {
        return co.exclusive(() => Promise.resolve((arg as (tx: unknown) => unknown)(txClient)));
      }
      if (Array.isArray(arg)) {
        return co.exclusive(async () => {
          const results: unknown[] = [];
          for (const p of arg) {
            if (!(p instanceof StorePromise)) {
              throw new Error("$transaction([...]) takes the client's own operations");
            }
            results.push(await p[RUN]({ inTx: true }));
          }
          return results;
        });
      }
      throw new Error("$transaction takes a function or an array of operations");
    };
    client.$connect = async () => co.init();
    client.$disconnect = async () => undefined;
    client.$on = () => undefined;
    client.$extends = () => {
      throw new Error("$extends is not supported by the on-device store; use the middleware option");
    };
  }
  return client;
}

/** A Prisma-shaped client over `store`. Cast it to the app's client type at
 *  the alias boundary (lib/mobile/db.ts). */
export function createStoreClient(
  store: Store,
  opts: StoreClientOptions = {},
): Record<string, unknown> & StoreClientHandle {
  return buildClient(new Coordinator(store, opts), false) as Record<string, unknown> &
    StoreClientHandle;
}
