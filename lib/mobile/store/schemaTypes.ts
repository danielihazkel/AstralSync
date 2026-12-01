/**
 * The on-device store's view of the Prisma schema: just enough to evaluate
 * the query subset the app uses (types for coercion and ordering, keys for
 * uniqueness, relations for includes, filters and cascades). Generated from
 * `Prisma.dmmf` by scripts/gen-store-schema.mts into schema.generated.ts —
 * never hand-edited, so schema changes flow in with a regenerate.
 */

export type ScalarType =
  | "Int"
  | "BigInt"
  | "Float"
  | "Decimal"
  | "String"
  | "Boolean"
  | "DateTime"
  | "Json"
  | "Bytes";

export interface ScalarFieldDef {
  name: string;
  kind: "scalar" | "enum";
  /** Scalar type, or the enum's name for `kind: "enum"`. */
  type: string;
  isRequired: boolean;
  isList: boolean;
  isId: boolean;
  isUnique: boolean;
  isUpdatedAt: boolean;
  /** `@default(...)`: a literal value, or a generator. */
  default?:
    | { kind: "autoincrement" }
    | { kind: "now" }
    | { kind: "uuid" }
    | { kind: "cuid" }
    | { kind: "value"; value: string | number | boolean | null };
}

export interface RelationFieldDef {
  name: string;
  /** Target model name. */
  type: string;
  relationName: string;
  isList: boolean;
  isRequired: boolean;
  /** FK fields on THIS model (owning side); empty on the back-reference. */
  fromFields: string[];
  /** Referenced fields on the target (owning side only). */
  toFields: string[];
  /** Owning side only. Undefined = Prisma's default (Restrict for a required
   *  relation, SetNull for an optional one). */
  onDelete?: "Cascade" | "SetNull" | "Restrict" | "NoAction" | "SetDefault";
}

export interface UniqueDef {
  /** The where-key Prisma accepts: the field name for a single field,
   *  `a_b` (or the `name:` given in the schema) for a compound key. */
  name: string;
  fields: string[];
}

export interface ModelDef {
  name: string;
  /** Prisma client delegate name ("astroSnapshot"). */
  delegate: string;
  scalars: ScalarFieldDef[];
  relations: RelationFieldDef[];
  /** Primary key first, then every other unique constraint. */
  uniques: UniqueDef[];
  /** The autoincrement field, if any. */
  autoincrement: string | null;
}

export interface StoreSchema {
  models: Record<string, ModelDef>;
  enums: Record<string, string[]>;
}
