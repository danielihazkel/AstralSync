import { isNullSentinel } from "./nullTypes";
import type { ScalarFieldDef } from "./schemaTypes";

/** Pure value helpers: coercion into the stored form, comparison, MySQL
 *  `utf8mb4_unicode_ci`-style folding and LIKE matching. */

export type Row = Readonly<Record<string, unknown>>;

/** Deep copy of a JSON value — what a JSON column round trip does (Dates
 *  become ISO strings, undefined members vanish). */
export function jsonClone(v: unknown): unknown {
  if (v === undefined || isNullSentinel(v)) return null;
  return JSON.parse(JSON.stringify(v)) as unknown;
}

export function toDate(v: unknown, field: string): Date {
  if (v instanceof Date) {
    if (Number.isNaN(v.getTime())) throw new TypeError(`Invalid Date for ${field}`);
    return new Date(v.getTime());
  }
  if (typeof v === "string" || typeof v === "number") {
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) throw new TypeError(`Invalid DateTime for ${field}: ${String(v)}`);
    return d;
  }
  throw new TypeError(`Expected a Date for ${field}, got ${typeof v}`);
}

/** A caller-supplied value → the stored representation for `field`. */
export function coerceInput(
  field: ScalarFieldDef,
  v: unknown,
  enums: Record<string, string[]>,
  model: string,
): unknown {
  const where = `${model}.${field.name}`;
  if (field.type === "Json") return jsonClone(v);
  if (v === null || isNullSentinel(v)) return null;
  if (field.isList) throw new TypeError(`Scalar lists are unsupported (${where})`);
  if (field.kind === "enum") {
    const values = enums[field.type] ?? [];
    if (typeof v !== "string" || !values.includes(v)) {
      throw new TypeError(
        `Invalid value for ${where}: expected ${field.type} (${values.join(", ")}), got ${String(v)}`,
      );
    }
    return v;
  }
  switch (field.type) {
    case "DateTime":
      return toDate(v, where);
    case "Int":
    case "BigInt":
      if (typeof v !== "number" || !Number.isInteger(v)) {
        throw new TypeError(`Expected an integer for ${where}, got ${String(v)}`);
      }
      return v;
    case "Float":
    case "Decimal":
      if (typeof v !== "number" || !Number.isFinite(v)) {
        throw new TypeError(`Expected a number for ${where}, got ${String(v)}`);
      }
      return v;
    case "Boolean":
      if (typeof v !== "boolean") throw new TypeError(`Expected a boolean for ${where}`);
      return v;
    case "String":
      if (typeof v !== "string") throw new TypeError(`Expected a string for ${where}`);
      return v;
    default:
      return v;
  }
}

/** A filter operand → comparable primitive for `field`. */
export function filterOperand(field: ScalarFieldDef, v: unknown): unknown {
  if (v === null || v === undefined || isNullSentinel(v)) return null;
  if (field.type === "DateTime") return toDate(v, field.name).getTime();
  return v;
}

/** A stored value → comparable primitive. */
export function comparable(v: unknown): unknown {
  return v instanceof Date ? v.getTime() : v;
}

/** Stored value → the copy handed to callers (never alias store state). */
export function outputValue(field: ScalarFieldDef, v: unknown): unknown {
  if (v === null || v === undefined) return null;
  if (v instanceof Date) return new Date(v.getTime());
  if (field.type === "Json") return structuredClone(v);
  return v;
}

/** Index key for a tuple of stored values. */
export function keyOf(values: readonly unknown[]): string {
  return values
    .map((v) => {
      if (v instanceof Date) return `d${v.getTime()}`;
      if (v === null || v === undefined) return "∅";
      return `${typeof v}:${String(v)}`;
    })
    .join("\u0000");
}

/** Accent- and case-insensitive form, approximating utf8mb4_unicode_ci. */
export function fold(s: string): string {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

const likeCache = new Map<string, RegExp>();

/**
 * MySQL LIKE as Prisma emits it for contains/startsWith/endsWith: the needle
 * is NOT escaped by Prisma, so `%` and `_` stay wildcards and a backslash
 * escapes the next character (lib/likeQuery.ts relies on exactly that).
 */
export function likeMatch(
  value: string,
  needle: string,
  mode: "contains" | "startsWith" | "endsWith",
): boolean {
  const cacheKey = `${mode}\u0000${needle}`;
  let re = likeCache.get(cacheKey);
  if (!re) {
    const n = fold(needle);
    let body = "";
    for (let i = 0; i < n.length; i++) {
      const c = n[i];
      if (c === "\\" && i + 1 < n.length) {
        body += escapeRegExp(n[++i]);
      } else if (c === "%") {
        body += "[\\s\\S]*";
      } else if (c === "_") {
        body += "[\\s\\S]";
      } else {
        body += escapeRegExp(c);
      }
    }
    const src =
      mode === "startsWith" ? `^${body}` : mode === "endsWith" ? `${body}$` : body;
    re = new RegExp(src, "u");
    if (likeCache.size > 500) likeCache.clear();
    likeCache.set(cacheKey, re);
  }
  return re.test(fold(value));
}

function escapeRegExp(c: string): string {
  return c.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
}

/** Total order for ORDER BY: numbers/dates numerically, strings by folded
 *  form then code point, booleans false < true. Nulls are handled by the
 *  caller (MySQL: first ascending, last descending). */
export function compareValues(a: unknown, b: unknown): number {
  const x = comparable(a);
  const y = comparable(b);
  if (typeof x === "string" && typeof y === "string") {
    const fx = fold(x);
    const fy = fold(y);
    if (fx !== fy) return fx < fy ? -1 : 1;
    return x === y ? 0 : x < y ? -1 : 1;
  }
  if (typeof x === "boolean" && typeof y === "boolean") return Number(x) - Number(y);
  if (typeof x === "number" && typeof y === "number") return x - y;
  const sx = JSON.stringify(x);
  const sy = JSON.stringify(y);
  return sx === sy ? 0 : sx < sy ? -1 : 1;
}

export function valuesEqual(a: unknown, b: unknown): boolean {
  const x = comparable(a);
  const y = comparable(b);
  if (x === y) return true;
  if (typeof x === "object" && typeof y === "object" && x !== null && y !== null) {
    return JSON.stringify(x) === JSON.stringify(y);
  }
  return false;
}

export function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (v === null || typeof v !== "object") return false;
  if (v instanceof Date || Array.isArray(v) || isNullSentinel(v)) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}
