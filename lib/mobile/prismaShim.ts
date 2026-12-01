/**
 * Runtime stand-in for `@prisma/client` in the offline (Capacitor) build —
 * the mobile build aliases `@prisma/client` here. Only runtime VALUES matter:
 * app code imports Prisma types with `import type` / inline `type`
 * specifiers, which compile away, and value imports are limited to the
 * `Prisma` namespace's error classes and null sentinels.
 *
 * Enum objects (`HouseSystem.placidus` style) are exported too, generated
 * from the Prisma schema (prismaEnums.generated.ts), so a future value
 * import of an enum keeps working.
 */
import {
  PrismaClientKnownRequestError,
  PrismaClientValidationError,
} from "./store/errors";
import { AnyNull, DbNull, JsonNull, NullTypes } from "./store/nullTypes";

class PrismaClientUnknownRequestError extends Error {
  constructor(
    message: string,
    readonly params: { clientVersion: string },
  ) {
    super(message);
    this.name = "PrismaClientUnknownRequestError";
  }
}

class PrismaClientInitializationError extends Error {
  constructor(
    message: string,
    readonly clientVersion: string,
  ) {
    super(message);
    this.name = "PrismaClientInitializationError";
  }
}

class PrismaClientRustPanicError extends Error {
  constructor(
    message: string,
    readonly clientVersion: string,
  ) {
    super(message);
    this.name = "PrismaClientRustPanicError";
  }
}

export const Prisma = {
  PrismaClientKnownRequestError,
  PrismaClientValidationError,
  PrismaClientUnknownRequestError,
  PrismaClientInitializationError,
  PrismaClientRustPanicError,
  DbNull,
  JsonNull,
  AnyNull,
  NullTypes,
  prismaVersion: { client: "on-device-store" },
  TransactionIsolationLevel: {
    ReadUncommitted: "ReadUncommitted",
    ReadCommitted: "ReadCommitted",
    RepeatableRead: "RepeatableRead",
    Serializable: "Serializable",
  },
  SortOrder: { asc: "asc", desc: "desc" },
  NullsOrder: { first: "first", last: "last" },
  QueryMode: { default: "default", insensitive: "insensitive" },
};

/** `new PrismaClient()` must never run on device — lib/mobile/db.ts is the
 *  client. Exported so an accidental import fails loudly, not silently. */
export class PrismaClient {
  constructor() {
    throw new Error(
      "PrismaClient is unavailable in the offline build; @/lib/db must resolve to lib/mobile/db.ts",
    );
  }
}

export * from "./prismaEnums.generated";
