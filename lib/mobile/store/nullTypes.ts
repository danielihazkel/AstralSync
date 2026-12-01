/**
 * `Prisma.DbNull` / `Prisma.JsonNull` / `Prisma.AnyNull` stand-ins. The store
 * maps every one of them to a plain `null` column value (the app never
 * distinguishes JSON null from SQL NULL on read — Prisma returns `null` for
 * both). Recognised by identity for these instances and by class name for
 * the real `@prisma/client` sentinels (Node tests).
 */

class NullTypesEnumValue {
  constructor(private readonly _name: string) {}
  _getName() {
    return this._name;
  }
  toString() {
    return this._name;
  }
}

class DbNullClass extends NullTypesEnumValue {}
class JsonNullClass extends NullTypesEnumValue {}
class AnyNullClass extends NullTypesEnumValue {}

export const DbNull = new DbNullClass("DbNull");
export const JsonNull = new JsonNullClass("JsonNull");
export const AnyNull = new AnyNullClass("AnyNull");

export const NullTypes = {
  DbNull: DbNullClass,
  JsonNull: JsonNullClass,
  AnyNull: AnyNullClass,
};

const SENTINEL_NAMES = new Set(["DbNull", "JsonNull", "AnyNull"]);

export function isNullSentinel(v: unknown): boolean {
  if (v === DbNull || v === JsonNull || v === AnyNull) return true;
  if (v === null || typeof v !== "object") return false;
  const getName = (v as { _getName?: unknown })._getName;
  if (typeof getName === "function") {
    const name = (getName as () => unknown).call(v);
    return typeof name === "string" && SENTINEL_NAMES.has(name);
  }
  return SENTINEL_NAMES.has((v as object).constructor?.name ?? "");
}
