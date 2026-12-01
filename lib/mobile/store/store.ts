import {
  PrismaClientKnownRequestError,
  PrismaClientValidationError,
  STORE_CLIENT_VERSION,
  type KnownRequestErrorCtor,
  type ValidationErrorCtor,
} from "./errors";
import type {
  ModelDef,
  RelationFieldDef,
  ScalarFieldDef,
  StoreSchema,
} from "./schemaTypes";
import {
  coerceInput,
  compareValues,
  comparable,
  filterOperand,
  isPlainObject,
  keyOf,
  likeMatch,
  outputValue,
  valuesEqual,
  type Row,
} from "./values";

/**
 * The on-device store: an in-memory implementation of the Prisma query
 * subset the app uses (see lib/mobile/README.md), driven entirely by the
 * generated StoreSchema.
 *
 * Every table is an immutable array of immutable rows: a write builds a new
 * array. That makes scopes (statement atomicity, interactive transactions,
 * rollback) a matter of remembering the previous array reference, and lets
 * lookup indexes be cached per array in a WeakMap.
 *
 * All query evaluation is synchronous; lib/mobile/store/client.ts adds the
 * Prisma-shaped async surface, transactions and lazy-table loading.
 */

type Args = Record<string, unknown>;
type Where = Record<string, unknown>;
/** SQL three-valued logic: null = UNKNOWN. */
type Tri = boolean | null;

interface TableState {
  rows: readonly Row[];
  nextId: number;
}

export interface StoreOptions {
  schema: StoreSchema;
  /** Error classes thrown for P20xx codes and validation failures. Default:
   *  lib/mobile/store/errors.ts; tests pass the real `Prisma` classes. */
  KnownRequestError?: KnownRequestErrorCtor;
  ValidationError?: ValidationErrorCtor;
  now?: () => Date;
}

export const READ_OPERATIONS = new Set([
  "findUnique",
  "findUniqueOrThrow",
  "findFirst",
  "findFirstOrThrow",
  "findMany",
  "count",
]);

export const WRITE_OPERATIONS = new Set([
  "create",
  "createMany",
  "update",
  "updateMany",
  "upsert",
  "delete",
  "deleteMany",
]);

export class Store {
  readonly schema: StoreSchema;
  private readonly KnownError: KnownRequestErrorCtor;
  private readonly ValidationError: ValidationErrorCtor;
  private readonly now: () => Date;
  private readonly tables = new Map<string, TableState>();
  /** Scope stack: each scope remembers the state of every table it first
   *  touched, for rollback. */
  private readonly scopes: Map<string, TableState>[] = [];
  private readonly indexCache = new WeakMap<readonly Row[], Map<string, Map<string, Row[]>>>();
  private readonly listeners = new Set<(models: ReadonlySet<string>) => void>();

  constructor(opts: StoreOptions) {
    this.schema = opts.schema;
    this.KnownError = opts.KnownRequestError ?? PrismaClientKnownRequestError;
    this.ValidationError = opts.ValidationError ?? PrismaClientValidationError;
    this.now = opts.now ?? (() => new Date());
    for (const name of Object.keys(this.schema.models)) {
      this.tables.set(name, { rows: [], nextId: 1 });
    }
  }

  // --- state -----------------------------------------------------------------

  model(name: string): ModelDef {
    const m = this.schema.models[name];
    if (!m) throw new Error(`Unknown model ${name}`);
    return m;
  }

  rows(model: string): readonly Row[] {
    return this.state(model).rows;
  }

  nextId(model: string): number {
    return this.state(model).nextId;
  }

  private state(model: string): TableState {
    const s = this.tables.get(model);
    if (!s) throw new Error(`Unknown model ${model}`);
    return s;
  }

  /** Replace a table wholesale, outside any scope (initial load, lazy
   *  tables). Not a write: listeners are not notified. */
  replaceTable(model: string, rows: readonly Row[], nextId?: number): void {
    const m = this.model(model);
    let next = nextId ?? 1;
    if (m.autoincrement) {
      for (const r of rows) {
        const id = r[m.autoincrement];
        if (typeof id === "number" && id >= next) next = id + 1;
      }
    }
    this.tables.set(model, { rows, nextId: next });
  }

  /** Subscribe to committed writes (persistence). */
  onCommit(fn: (models: ReadonlySet<string>) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private setState(model: string, next: TableState): void {
    const top = this.scopes[this.scopes.length - 1];
    if (!top) throw new Error("Store write outside a scope");
    if (!top.has(model)) top.set(model, this.state(model));
    this.tables.set(model, next);
  }

  // --- scopes ----------------------------------------------------------------

  get inScope(): boolean {
    return this.scopes.length > 0;
  }

  begin(): void {
    this.scopes.push(new Map());
  }

  commit(): void {
    const done = this.scopes.pop();
    if (!done) throw new Error("commit without begin");
    const parent = this.scopes[this.scopes.length - 1];
    if (parent) {
      for (const [model, st] of done) if (!parent.has(model)) parent.set(model, st);
      return;
    }
    if (done.size === 0) return;
    const changed = new Set(done.keys());
    for (const fn of this.listeners) fn(changed);
  }

  rollback(): void {
    const done = this.scopes.pop();
    if (!done) throw new Error("rollback without begin");
    for (const [model, st] of done) this.tables.set(model, st);
  }

  /** Run `fn` as one atomic statement (a nested scope). */
  atomic<T>(fn: () => T): T {
    this.begin();
    try {
      const out = fn();
      this.commit();
      return out;
    } catch (e) {
      this.rollback();
      throw e;
    }
  }

  // --- errors ----------------------------------------------------------------

  knownError(code: string, message: string, meta?: Record<string, unknown>): Error {
    return new this.KnownError(message, { code, clientVersion: STORE_CLIENT_VERSION, meta });
  }

  validationError(message: string): Error {
    return new this.ValidationError(message, { clientVersion: STORE_CLIENT_VERSION });
  }

  // --- entry point -----------------------------------------------------------

  /** Execute one Prisma operation synchronously. Writes are atomic. */
  execute(model: string, operation: string, rawArgs: unknown): unknown {
    const args = (rawArgs ?? {}) as Args;
    if (!isPlainObject(args)) throw this.validationError(`Invalid arguments for ${model}.${operation}`);
    try {
      switch (operation) {
        case "findMany":
          return this.findMany(model, args).map((r) => this.project(model, r, args));
        case "findFirst":
        case "findFirstOrThrow": {
          const [row] = this.findMany(model, { ...args, take: 1 });
          if (!row) {
            if (operation === "findFirstOrThrow") throw this.notFound(model, "No record was found for a query.");
            return null;
          }
          return this.project(model, row, args);
        }
        case "findUnique":
        case "findUniqueOrThrow": {
          const row = this.findUniqueRow(model, args.where);
          if (!row) {
            if (operation === "findUniqueOrThrow") throw this.notFound(model, "No record was found for a query.");
            return null;
          }
          return this.project(model, row, args);
        }
        case "count":
          return this.count(model, args);
        case "create":
          return this.atomic(() => this.project(model, this.createRow(model, args.data), args));
        case "createMany":
          return this.atomic(() => this.createMany(model, args));
        case "update":
          return this.atomic(() => this.project(model, this.updateUnique(model, args), args));
        case "updateMany":
          return this.atomic(() => this.updateMany(model, args));
        case "upsert":
          return this.atomic(() => this.upsert(model, args));
        case "delete":
          return this.atomic(() => this.deleteUnique(model, args));
        case "deleteMany":
          return this.atomic(() => this.deleteMany(model, args));
        default:
          throw this.validationError(
            `${model}.${operation} is not supported by the on-device store`,
          );
      }
    } catch (e) {
      if (e instanceof TypeError) throw this.validationError(e.message);
      throw e;
    }
  }

  private notFound(model: string, cause: string): Error {
    return this.knownError(
      "P2025",
      cause.startsWith("No record")
        ? cause
        : `An operation failed because it depends on one or more records that were required but not found. ${cause}`,
      { modelName: model, cause },
    );
  }

  // --- reads -----------------------------------------------------------------

  private scalar(m: ModelDef, name: string): ScalarFieldDef | undefined {
    return m.scalars.find((s) => s.name === name);
  }

  private relation(m: ModelDef, name: string): RelationFieldDef | undefined {
    return m.relations.find((r) => r.name === name);
  }

  /** Rows of `model` whose `fields` equal `values` (cached hash index). */
  private lookup(model: string, fields: readonly string[], values: readonly unknown[]): Row[] {
    if (values.some((v) => v === null || v === undefined)) return [];
    const rows = this.rows(model);
    let perArray = this.indexCache.get(rows);
    if (!perArray) {
      perArray = new Map();
      this.indexCache.set(rows, perArray);
    }
    const fieldsKey = fields.join(",");
    let index = perArray.get(fieldsKey);
    if (!index) {
      index = new Map();
      for (const r of rows) {
        const k = keyOf(fields.map((f) => r[f]));
        const bucket = index.get(k);
        if (bucket) bucket.push(r);
        else index.set(k, [r]);
      }
      perArray.set(fieldsKey, index);
    }
    return index.get(keyOf(values)) ?? [];
  }

  /** Related rows of `row` through relation `rel` of model `m`. */
  private related(m: ModelDef, row: Row, rel: RelationFieldDef): Row[] {
    if (rel.fromFields.length > 0) {
      return this.lookup(rel.type, rel.toFields, rel.fromFields.map((f) => row[f]));
    }
    const back = this.backReference(m, rel);
    return this.lookup(rel.type, back.fromFields, back.toFields.map((f) => row[f]));
  }

  /** The owning side of a back-reference relation field. */
  private backReference(m: ModelDef, rel: RelationFieldDef): RelationFieldDef {
    const target = this.model(rel.type);
    const back = target.relations.find(
      (r) =>
        r.relationName === rel.relationName &&
        r.type === m.name &&
        r.fromFields.length > 0 &&
        (target.name !== m.name || r.name !== rel.name),
    );
    if (!back) throw new Error(`No owning side for ${m.name}.${rel.name}`);
    return back;
  }

  /** Expand compound unique keys (`profileId_version: {…}`) into fields. */
  private expandUnique(m: ModelDef, where: Where): Where {
    let out: Where | null = null;
    for (const [k, v] of Object.entries(where)) {
      const u = m.uniques.find((x) => x.name === k && x.fields.length > 1);
      if (u && isPlainObject(v)) {
        out ??= { ...where };
        delete out[k];
        for (const f of u.fields) out[f] = v[f];
      }
    }
    return out ?? where;
  }

  findUniqueRow(model: string, where: unknown): Row | null {
    if (!isPlainObject(where)) throw this.validationError(`${model}: a unique \`where\` is required`);
    const m = this.model(model);
    const expanded = this.expandUnique(m, where);
    const unique = m.uniques.find((u) =>
      u.fields.every((f) => {
        const v = expanded[f];
        return v !== undefined && v !== null && !isPlainObject(v);
      }),
    );
    if (!unique) {
      throw this.validationError(
        `${model}: \`where\` needs at least one unique key (${m.uniques.map((u) => u.name).join(", ")})`,
      );
    }
    const s = (f: string) => this.scalar(m, f)!;
    const candidates = this.lookup(
      model,
      unique.fields,
      unique.fields.map((f) => this.storedKeyValue(s(f), expanded[f])),
    );
    return candidates.find((r) => this.matches(m, r, expanded) === true) ?? null;
  }

  /** A where-key value in its stored form (Dates for DateTime). */
  private storedKeyValue(field: ScalarFieldDef, v: unknown): unknown {
    if (field.type === "DateTime" && v !== null && v !== undefined) {
      return new Date(filterOperand(field, v) as number);
    }
    return v;
  }

  private findMany(model: string, args: Args): Row[] {
    if (args.distinct !== undefined) {
      throw this.validationError("`distinct` is not supported by the on-device store");
    }
    const m = this.model(model);
    return this.pipeline(m, this.rows(model), args);
  }

  /** where → orderBy → cursor → skip/take over `rows` (all of model m). */
  private pipeline(m: ModelDef, rows: readonly Row[], args: Args): Row[] {
    const where = args.where as Where | undefined;
    let out = where ? rows.filter((r) => this.matches(m, r, where) === true) : rows.slice();

    const orderBy = normalizeOrderBy(args.orderBy);
    const cursor = args.cursor as Where | undefined;
    const cursorFields = cursor ? Object.keys(this.expandUnique(m, cursor)) : [];
    let take = args.take as number | undefined;
    const skip = (args.skip as number | undefined) ?? 0;
    const backwards = take !== undefined && take < 0;
    if (backwards) take = -take!;

    const cmp = this.comparator(m, orderBy, cursorFields);
    const order = new Map(rows.map((r, i) => [r, i] as const));
    const sorter = (a: Row, b: Row) => cmp(a, b) || order.get(a)! - order.get(b)!;
    out.sort(backwards ? (a, b) => sorter(b, a) : sorter);

    if (cursor) {
      const cursorRow = this.findUniqueRow(m.name, cursor);
      if (!cursorRow) return [];
      out = out.filter((r) => (backwards ? -cmp(r, cursorRow) : cmp(r, cursorRow)) >= 0);
    }
    if (skip > 0) out = out.slice(skip);
    if (take !== undefined) out = out.slice(0, take);
    if (backwards) out.reverse();
    return out;
  }

  private comparator(
    m: ModelDef,
    orderBy: Record<string, unknown>[],
    tieFields: string[],
  ): (a: Row, b: Row) => number {
    const keys: Array<(a: Row, b: Row) => number> = [];
    for (const item of orderBy) {
      for (const [field, spec] of Object.entries(item)) {
        keys.push(this.orderKey(m, field, spec));
      }
    }
    for (const f of tieFields) {
      if (!orderBy.some((o) => f in o)) keys.push(this.orderKey(m, f, "asc"));
    }
    return (a, b) => {
      for (const k of keys) {
        const c = k(a, b);
        if (c !== 0) return c;
      }
      return 0;
    };
  }

  private orderKey(m: ModelDef, field: string, spec: unknown): (a: Row, b: Row) => number {
    const rel = this.relation(m, field);
    if (rel) {
      if (rel.isList || !isPlainObject(spec)) {
        throw this.validationError(`orderBy on ${m.name}.${field} is not supported by the on-device store`);
      }
      const target = this.model(rel.type);
      const inner = this.comparator(target, [spec], []);
      return (a, b) => {
        const ra = this.related(m, a, rel)[0];
        const rb = this.related(m, b, rel)[0];
        if (!ra || !rb) return ra ? 1 : rb ? -1 : 0;
        return inner(ra, rb);
      };
    }
    if (!this.scalar(m, field)) throw this.validationError(`Unknown orderBy field ${m.name}.${field}`);
    let dir: "asc" | "desc";
    let nulls: "first" | "last" | undefined;
    if (spec === "asc" || spec === "desc") dir = spec;
    else if (isPlainObject(spec) && (spec.sort === "asc" || spec.sort === "desc")) {
      dir = spec.sort;
      nulls = spec.nulls as "first" | "last" | undefined;
    } else throw this.validationError(`Invalid orderBy for ${m.name}.${field}`);
    // MySQL: NULL sorts lowest — first ascending, last descending.
    const nullsFirst = nulls ? nulls === "first" : dir === "asc";
    const sign = dir === "asc" ? 1 : -1;
    return (a, b) => {
      const x = a[field];
      const y = b[field];
      const xn = x === null || x === undefined;
      const yn = y === null || y === undefined;
      if (xn || yn) {
        if (xn && yn) return 0;
        return xn === nullsFirst ? -1 : 1;
      }
      return sign * compareValues(x, y);
    };
  }

  // --- filters ---------------------------------------------------------------

  matches(m: ModelDef, row: Row, where: Where): Tri {
    let result: Tri = true;
    for (const [key, cond] of Object.entries(where)) {
      if (cond === undefined) continue;
      const r = this.matchKey(m, row, key, cond);
      if (r === false) return false;
      if (r === null) result = null;
    }
    return result;
  }

  private matchKey(m: ModelDef, row: Row, key: string, cond: unknown): Tri {
    if (key === "AND") return and(asArray(cond).map((w) => this.matches(m, row, w as Where)));
    if (key === "OR") {
      const items = asArray(cond);
      return or(items.map((w) => this.matches(m, row, w as Where)));
    }
    if (key === "NOT") {
      // Prisma: NOT [a, b] = (NOT a) AND (NOT b).
      return and(asArray(cond).map((w) => not(this.matches(m, row, w as Where))));
    }
    const scalar = this.scalar(m, key);
    if (scalar) return this.matchScalar(scalar, row[key], cond);
    const rel = this.relation(m, key);
    if (rel) return this.matchRelation(m, row, rel, cond);
    // A compound unique key used as a filter.
    const u = m.uniques.find((x) => x.name === key && x.fields.length > 1);
    if (u && isPlainObject(cond)) return this.matches(m, row, cond);
    throw this.validationError(`Unknown filter field ${m.name}.${key}`);
  }

  private matchRelation(m: ModelDef, row: Row, rel: RelationFieldDef, cond: unknown): Tri {
    const rows = this.related(m, row, rel);
    const target = this.model(rel.type);
    if (rel.isList) {
      if (!isPlainObject(cond)) throw this.validationError(`Invalid list relation filter on ${m.name}.${rel.name}`);
      for (const [op, w] of Object.entries(cond)) {
        if (w === undefined) continue;
        let r: boolean;
        if (op === "some") r = rows.some((x) => this.matches(target, x, w as Where) === true);
        else if (op === "every") r = rows.every((x) => this.matches(target, x, w as Where) === true);
        else if (op === "none") r = !rows.some((x) => this.matches(target, x, w as Where) === true);
        else throw this.validationError(`Unknown list relation filter ${op}`);
        if (!r) return false;
      }
      return true;
    }
    const other = rows[0];
    if (cond === null) return other === undefined;
    if (!isPlainObject(cond)) throw this.validationError(`Invalid relation filter on ${m.name}.${rel.name}`);
    const keys = Object.keys(cond);
    if (keys.length > 0 && keys.every((k) => k === "is" || k === "isNot")) {
      let result: Tri = true;
      if (cond.is !== undefined) {
        result = cond.is === null ? other === undefined : other !== undefined && this.matches(target, other, cond.is as Where) === true;
      }
      if (result && cond.isNot !== undefined) {
        result = cond.isNot === null ? other !== undefined : other === undefined || this.matches(target, other, cond.isNot as Where) !== true;
      }
      return result;
    }
    return other !== undefined && this.matches(target, other, cond) === true;
  }

  private matchScalar(field: ScalarFieldDef, raw: unknown, cond: unknown): Tri {
    const value = comparable(raw);
    const isNull = value === null || value === undefined;
    if (!isPlainObject(cond) || field.type === "Json") {
      if (field.type === "Json" && isPlainObject(cond) && "equals" in cond) {
        cond = cond.equals;
      }
      const operand = filterOperand(field, cond);
      if (operand === null) return isNull;
      if (isNull) return null;
      return valuesEqual(value, operand);
    }
    let result: Tri = true;
    for (const [op, arg] of Object.entries(cond)) {
      if (arg === undefined || op === "mode") continue;
      const r = this.scalarOp(field, raw, value, isNull, op, arg);
      if (r === false) return false;
      if (r === null) result = null;
    }
    return result;
  }

  private scalarOp(
    field: ScalarFieldDef,
    raw: unknown,
    value: unknown,
    isNull: boolean,
    op: string,
    arg: unknown,
  ): Tri {
    switch (op) {
      case "equals":
        return this.matchScalar(field, raw, arg === null ? null : { in: [arg] });
      case "not":
        if (arg === null) return !isNull;
        if (isPlainObject(arg)) return not(this.matchScalar(field, raw, arg));
        return isNull ? null : !valuesEqual(value, filterOperand(field, arg));
      case "in":
      case "notIn": {
        if (isNull) return null;
        const hit = (arg as unknown[]).some((x) => valuesEqual(value, filterOperand(field, x)));
        return op === "in" ? hit : !hit;
      }
      case "lt":
      case "lte":
      case "gt":
      case "gte": {
        const o = filterOperand(field, arg);
        if (isNull || o === null) return null;
        const c = compareValues(value, o);
        return op === "lt" ? c < 0 : op === "lte" ? c <= 0 : op === "gt" ? c > 0 : c >= 0;
      }
      case "contains":
      case "startsWith":
      case "endsWith":
        return isNull ? null : likeMatch(String(value), String(arg), op);
      default:
        throw this.validationError(`Filter operator \`${op}\` is not supported by the on-device store`);
    }
  }

  // --- projection ------------------------------------------------------------

  project(model: string, row: Row, args: Args): Record<string, unknown> {
    const m = this.model(model);
    const select = args.select as Args | undefined;
    const include = args.include as Args | undefined;
    if (select && include) throw this.validationError("Use `select` or `include`, not both");
    const out: Record<string, unknown> = {};
    if (select) {
      for (const [k, v] of Object.entries(select)) {
        if (!v) continue;
        const s = this.scalar(m, k);
        if (s) out[k] = outputValue(s, row[k]);
        else out[k] = this.projectRelation(m, row, k, v);
      }
      return out;
    }
    for (const s of m.scalars) out[s.name] = outputValue(s, row[s.name]);
    if (include) {
      for (const [k, v] of Object.entries(include)) {
        if (v) out[k] = this.projectRelation(m, row, k, v);
      }
    }
    return out;
  }

  private projectRelation(m: ModelDef, row: Row, key: string, spec: unknown): unknown {
    if (key === "_count") return this.projectCount(m, row, spec);
    const rel = this.relation(m, key);
    if (!rel) throw this.validationError(`Unknown field ${m.name}.${key}`);
    const nested = (isPlainObject(spec) ? spec : {}) as Args;
    const rows = this.related(m, row, rel);
    if (rel.isList) {
      const target = this.model(rel.type);
      return this.pipeline(target, rows, nested).map((r) => this.project(rel.type, r, nested));
    }
    return rows[0] ? this.project(rel.type, rows[0], nested) : null;
  }

  private projectCount(m: ModelDef, row: Row, spec: unknown): Record<string, number> {
    const select = isPlainObject(spec) && isPlainObject(spec.select) ? spec.select : null;
    const out: Record<string, number> = {};
    for (const rel of m.relations) {
      if (!rel.isList) continue;
      const want = select ? select[rel.name] : true;
      if (!want) continue;
      const where = isPlainObject(want) ? (want.where as Where | undefined) : undefined;
      const rows = this.related(m, row, rel);
      const target = this.model(rel.type);
      out[rel.name] = where ? rows.filter((r) => this.matches(target, r, where) === true).length : rows.length;
    }
    return out;
  }

  private count(model: string, args: Args): number {
    const m = this.model(model);
    return this.pipeline(m, this.rows(model), { ...args, select: undefined }).length;
  }

  // --- writes ----------------------------------------------------------------

  private buildRow(m: ModelDef, data: unknown): Record<string, unknown> {
    if (!isPlainObject(data)) throw this.validationError(`${m.name}: \`data\` must be an object`);
    const row: Record<string, unknown> = {};
    const fk: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(data)) {
      if (v === undefined) continue;
      if (this.scalar(m, k)) continue;
      const rel = this.relation(m, k);
      if (!rel) throw this.validationError(`Unknown argument \`${k}\` for ${m.name}`);
      Object.assign(fk, this.connectFields(m, rel, v, "create"));
    }
    const now = this.now();
    const st = this.state(m.name);
    let nextId = st.nextId;
    for (const s of m.scalars) {
      let v: unknown = s.name in fk ? fk[s.name] : data[s.name];
      if (v === undefined) {
        const d = s.default;
        if (d?.kind === "autoincrement") v = nextId;
        else if (d?.kind === "now" || s.isUpdatedAt) v = new Date(now.getTime());
        else if (d?.kind === "value") v = d.value;
        else if (d?.kind === "uuid" || d?.kind === "cuid") v = globalThis.crypto.randomUUID();
        else if (!s.isRequired) v = null;
        else throw this.validationError(`Argument \`${s.name}\` is missing for ${m.name}.create`);
      }
      v = coerceInput(s, v, this.schema.enums, m.name);
      if (v === null && s.isRequired) {
        throw this.validationError(`Argument \`${s.name}\` must not be null (${m.name})`);
      }
      row[s.name] = v;
    }
    if (m.autoincrement) {
      const id = row[m.autoincrement] as number;
      if (id >= nextId) nextId = id + 1;
    }
    this.tables.set(m.name, { ...this.state(m.name), nextId });
    return row;
  }

  /** `relation: { connect: {...} }` / `{ disconnect: true }` on the owning
   *  side → FK field values. Other nested writes are unsupported. */
  private connectFields(
    m: ModelDef,
    rel: RelationFieldDef,
    v: unknown,
    op: "create" | "update",
  ): Record<string, unknown> {
    if (rel.fromFields.length === 0 || !isPlainObject(v)) {
      throw this.validationError(`Nested writes on ${m.name}.${rel.name} are not supported by the on-device store`);
    }
    const keys = Object.keys(v);
    if (keys.length === 1 && keys[0] === "connect") {
      const target = this.findUniqueRow(rel.type, v.connect);
      if (!target) throw this.notFound(m.name, `No '${rel.type}' record was found for a nested connect on relation '${rel.relationName}'.`);
      const out: Record<string, unknown> = {};
      rel.fromFields.forEach((f, i) => (out[f] = target[rel.toFields[i]]));
      return out;
    }
    if (op === "update" && keys.length === 1 && keys[0] === "disconnect" && v.disconnect === true) {
      const out: Record<string, unknown> = {};
      for (const f of rel.fromFields) out[f] = null;
      return out;
    }
    throw this.validationError(`Nested writes on ${m.name}.${rel.name} are not supported by the on-device store`);
  }

  /** P2002 when `row` collides with an existing row (other than `self`). */
  private uniqueViolation(m: ModelDef, row: Row, self?: Row): Error | null {
    for (const u of m.uniques) {
      const values = u.fields.map((f) => row[f]);
      if (values.some((v) => v === null || v === undefined)) continue;
      const hit = this.lookup(m.name, u.fields, values).find((r) => r !== self);
      if (hit) {
        return this.knownError(
          "P2002",
          `Unique constraint failed on the ${u.fields.length > 1 ? "constraint" : "fields"}: \`${u.fields.length > 1 ? u.name : u.fields[0]}\``,
          { modelName: m.name, target: u.fields.length > 1 ? u.name : u.fields },
        );
      }
    }
    return null;
  }

  /** P2003 when a FK points at a missing row. */
  private checkForeignKeys(m: ModelDef, row: Row): void {
    for (const rel of m.relations) {
      if (rel.fromFields.length === 0) continue;
      const values = rel.fromFields.map((f) => row[f]);
      if (values.some((v) => v === null || v === undefined)) continue;
      if (this.lookup(rel.type, rel.toFields, values).length === 0) {
        throw this.knownError(
          "P2003",
          `Foreign key constraint violated on the fields: (\`${rel.fromFields.join("`, `")}\`)`,
          { modelName: m.name, field_name: rel.fromFields.join(",") },
        );
      }
    }
  }

  private insert(m: ModelDef, rows: Row[]): void {
    const st = this.state(m.name);
    this.setState(m.name, { rows: [...st.rows, ...rows], nextId: st.nextId });
  }

  createRow(model: string, data: unknown): Row {
    const m = this.model(model);
    const row = Object.freeze(this.buildRow(m, data));
    const dup = this.uniqueViolation(m, row);
    if (dup) throw dup;
    this.checkForeignKeys(m, row);
    this.insert(m, [row]);
    return row;
  }

  private createMany(model: string, args: Args): { count: number } {
    const m = this.model(model);
    const list = Array.isArray(args.data) ? args.data : [args.data];
    const skip = args.skipDuplicates === true;
    let count = 0;
    for (const data of list) {
      const row = Object.freeze(this.buildRow(m, data));
      const dup = this.uniqueViolation(m, row);
      if (dup) {
        if (skip) continue;
        throw dup;
      }
      this.checkForeignKeys(m, row);
      this.insert(m, [row]);
      count++;
    }
    return { count };
  }

  private applyUpdate(m: ModelDef, row: Row, data: unknown): Row {
    if (!isPlainObject(data)) throw this.validationError(`${m.name}: \`data\` must be an object`);
    const next: Record<string, unknown> = { ...row };
    let touchedUpdatedAt = false;
    for (const [k, v] of Object.entries(data)) {
      if (v === undefined) continue;
      const s = this.scalar(m, k);
      if (!s) {
        const rel = this.relation(m, k);
        if (!rel) throw this.validationError(`Unknown argument \`${k}\` for ${m.name}`);
        Object.assign(next, this.connectFields(m, rel, v, "update"));
        continue;
      }
      if (s.isUpdatedAt) touchedUpdatedAt = true;
      let value: unknown = v;
      if (s.type !== "Json" && isPlainObject(v)) {
        const [op, operand] = Object.entries(v)[0] ?? [];
        const cur = row[k] as number | null;
        switch (op) {
          case "set":
            value = operand;
            break;
          case "increment":
            value = cur === null ? null : cur + (operand as number);
            break;
          case "decrement":
            value = cur === null ? null : cur - (operand as number);
            break;
          case "multiply":
            value = cur === null ? null : cur * (operand as number);
            break;
          case "divide":
            value = cur === null ? null : s.type === "Int" ? Math.trunc(cur / (operand as number)) : cur / (operand as number);
            break;
          default:
            throw this.validationError(`Unknown update operation \`${String(op)}\` on ${m.name}.${k}`);
        }
      }
      value = coerceInput(s, value, this.schema.enums, m.name);
      if (value === null && s.isRequired) {
        throw this.validationError(`Argument \`${k}\` must not be null (${m.name})`);
      }
      next[k] = value;
    }
    if (!touchedUpdatedAt) {
      for (const s of m.scalars) if (s.isUpdatedAt) next[s.name] = new Date(this.now().getTime());
    }
    return Object.freeze(next);
  }

  private replaceRows(m: ModelDef, pairs: Map<Row, Row>): void {
    const st = this.state(m.name);
    this.setState(m.name, { rows: st.rows.map((r) => pairs.get(r) ?? r), nextId: st.nextId });
  }

  private updateRows(m: ModelDef, targets: Row[], data: unknown): Row[] {
    const out: Row[] = [];
    for (const row of targets) {
      const next = this.applyUpdate(m, row, data);
      const dup = this.uniqueViolation(m, next, row);
      if (dup) throw dup;
      this.checkForeignKeys(m, next);
      this.replaceRows(m, new Map([[row, next]]));
      out.push(next);
    }
    return out;
  }

  private updateUnique(model: string, args: Args): Row {
    const m = this.model(model);
    const row = this.findUniqueRow(model, args.where);
    if (!row) throw this.notFound(model, "Record to update not found.");
    return this.updateRows(m, [row], args.data)[0];
  }

  private updateMany(model: string, args: Args): { count: number } {
    const m = this.model(model);
    const targets = this.findMany(model, { where: args.where });
    return { count: this.updateRows(m, targets, args.data).length };
  }

  private upsert(model: string, args: Args): Record<string, unknown> {
    const m = this.model(model);
    const row = this.findUniqueRow(model, args.where);
    const out = row
      ? this.updateRows(m, [row], args.update)[0]
      : this.createRow(model, args.create);
    return this.project(model, out, args);
  }

  private deleteUnique(model: string, args: Args): Record<string, unknown> {
    const row = this.findUniqueRow(model, args.where);
    if (!row) throw this.notFound(model, "Record to delete does not exist.");
    const out = this.project(model, row, args);
    this.deleteRows(this.model(model), [row]);
    return out;
  }

  private deleteMany(model: string, args: Args): { count: number } {
    const targets = this.findMany(model, { where: args.where });
    this.deleteRows(this.model(model), targets);
    return { count: targets.length };
  }

  /** Delete rows and apply every referential action pointing at them. */
  private deleteRows(m: ModelDef, targets: Row[]): void {
    if (targets.length === 0) return;
    const doomed = new Set(targets);
    for (const child of Object.values(this.schema.models)) {
      for (const rel of child.relations) {
        if (rel.type !== m.name || rel.fromFields.length === 0) continue;
        const dependents = new Set<Row>();
        for (const t of targets) {
          for (const r of this.lookup(child.name, rel.fromFields, rel.toFields.map((f) => t[f]))) {
            dependents.add(r);
          }
        }
        if (child.name === m.name) for (const t of targets) dependents.delete(t);
        if (dependents.size === 0) continue;
        const action = rel.onDelete ?? (rel.isRequired ? "Restrict" : "SetNull");
        if (action === "Cascade") {
          this.deleteRows(child, [...dependents]);
        } else if (action === "SetNull" || action === "SetDefault") {
          const pairs = new Map<Row, Row>();
          for (const r of dependents) {
            const next: Record<string, unknown> = { ...r };
            for (const f of rel.fromFields) {
              const s = this.scalar(child, f)!;
              next[f] = action === "SetDefault" && s.default?.kind === "value" ? s.default.value : null;
              if (next[f] === null && s.isRequired) {
                throw this.knownError("P2011", `Null constraint violation on the fields: (\`${f}\`)`, { constraint: [f] });
              }
            }
            pairs.set(r, Object.freeze(next));
          }
          this.replaceRows(child, pairs);
        } else {
          throw this.knownError(
            "P2003",
            `Foreign key constraint violated on the fields: (\`${rel.fromFields.join("`, `")}\`)`,
            { modelName: m.name, field_name: rel.fromFields.join(",") },
          );
        }
      }
    }
    const st = this.state(m.name);
    this.setState(m.name, { rows: st.rows.filter((r) => !doomed.has(r)), nextId: st.nextId });
  }
}

function normalizeOrderBy(v: unknown): Record<string, unknown>[] {
  if (v === undefined || v === null) return [];
  return (Array.isArray(v) ? v : [v]).filter(isPlainObject);
}

function asArray(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [v];
}

function and(xs: Tri[]): Tri {
  let r: Tri = true;
  for (const x of xs) {
    if (x === false) return false;
    if (x === null) r = null;
  }
  return r;
}

function or(xs: Tri[]): Tri {
  let r: Tri = false;
  for (const x of xs) {
    if (x === true) return true;
    if (x === null) r = null;
  }
  return r;
}

function not(x: Tri): Tri {
  return x === null ? null : !x;
}
