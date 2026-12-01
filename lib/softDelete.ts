/**
 * Soft-delete filter (and write-once guard) for the Prisma client extension
 * in lib/db.ts and the offline store in lib/mobile/db.ts. Pure so
 * node-env tests cover it without a database.
 *
 * Models with a nullable `deletedAt` column are "trashed" rather than
 * removed: every ordinary read/update/delete is narrowed to live rows
 * (`deletedAt: null`) unless the caller names `deletedAt` in its own `where`
 * — the Trash surfaces do exactly that to list, restore or purge rows.
 */

export const SOFT_DELETE_MODELS = new Set([
  "Profile",
  "JournalEntry",
  "LifeEvent",
]);

/** Operations whose `where` is narrowed. Creates are untouched (a new row
 *  is live by definition); aggregates and groupBy aren't used on these
 *  models. `upsert` is excluded deliberately — its unique `where` cannot
 *  carry the filter and nothing upserts a profile or journal entry. */
export const SOFT_DELETE_OPERATIONS = new Set([
  "findUnique",
  "findUniqueOrThrow",
  "findFirst",
  "findFirstOrThrow",
  "findMany",
  "count",
  "update",
  "updateMany",
  "delete",
  "deleteMany",
]);

/** Add `deletedAt: null` to `args.where` unless the caller already filters on
 *  `deletedAt` (explicit trash access). Never mutates the input. */
export function withLiveFilter<
  T extends { where?: Record<string, unknown> | undefined } & Record<string, unknown>,
>(args: T | undefined): T {
  const base = (args ?? {}) as T;
  const where = base.where ?? {};
  if (Object.prototype.hasOwnProperty.call(where, "deletedAt")) return base;
  return { ...base, where: { ...where, deletedAt: null } };
}

export function shouldFilter(model: string, operation: string): boolean {
  return SOFT_DELETE_MODELS.has(model) && SOFT_DELETE_OPERATIONS.has(operation);
}

/** Models owned by a profile that the ephemeral reads (transits, cycles,
 *  search, calendar, forecasts) look up directly by `profileId` — they must
 *  not see a trashed profile's snapshots either. Reads only: these are
 *  write-once models, and the profile purge cascades through the DB. */
export const PROFILE_OWNED_MODELS = new Set([
  "AstroSnapshot",
  "NumeroSnapshot",
  "HebrewSnapshot",
  "JournalEntry",
  "LifeEvent",
]);

const READ_OPERATIONS = new Set([
  "findUnique",
  "findUniqueOrThrow",
  "findFirst",
  "findFirstOrThrow",
  "findMany",
  "count",
]);

export function shouldFilterViaProfile(model: string, operation: string): boolean {
  return PROFILE_OWNED_MODELS.has(model) && READ_OPERATIONS.has(operation);
}

/** Add `profile: { deletedAt: null }` unless the caller already filters on
 *  the profile relation. Never mutates the input. */
export function withLiveProfileFilter<
  T extends { where?: Record<string, unknown> | undefined } & Record<string, unknown>,
>(args: T | undefined): T {
  const base = (args ?? {}) as T;
  const where = base.where ?? {};
  if (Object.prototype.hasOwnProperty.call(where, "profile")) return base;
  return { ...base, where: { ...where, profile: { deletedAt: null } } };
}

// Snapshots are write-once (PRD §6): editing birth data creates a new version
// row, never an UPDATE. This client-level guard makes the rule structural —
// snapshot rows can only be created here, and only deleted by the DB-level
// cascade when their profile is hard-deleted.
export const WRITE_ONCE_MODELS = new Set([
  "AstroSnapshot",
  "NumeroSnapshot",
  "HebrewSnapshot",
]);
export const BLOCKED_OPERATIONS = new Set([
  "update",
  "updateMany",
  "updateManyAndReturn",
  "upsert",
  "delete",
  "deleteMany",
]);

/**
 * Every query's pre-flight, shared by the Prisma client extension (lib/db.ts)
 * and the on-device store (lib/mobile/db.ts): throw on a write to a
 * write-once model, then apply the soft-delete narrowing. Returns the args to
 * run; never mutates the input.
 */
export function guardQueryArgs(
  model: string,
  operation: string,
  args: unknown,
): unknown {
  if (WRITE_ONCE_MODELS.has(model) && BLOCKED_OPERATIONS.has(operation)) {
    throw new Error(
      `${model} is write-once: ${operation} is forbidden; create a new snapshot version instead`,
    );
  }
  // Soft delete: profiles and journal entries in the Trash are invisible to
  // every ordinary query — only a caller that names `deletedAt` itself (the
  // Trash service) sees them.
  type Args = { where?: Record<string, unknown> } & Record<string, unknown>;
  let next = args as Args;
  if (shouldFilter(model, operation)) next = withLiveFilter(next);
  // Snapshots and notes of a trashed profile are hidden too, via the
  // relation, so the ephemeral reads that query them by profileId 404 like
  // the profile view does.
  if (shouldFilterViaProfile(model, operation)) {
    next = withLiveProfileFilter(next);
  }
  return next;
}
