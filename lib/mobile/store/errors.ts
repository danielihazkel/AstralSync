/**
 * Prisma's error shapes, for the on-device store. The constructor signature
 * matches `Prisma.PrismaClientKnownRequestError` exactly, so the store can be
 * handed the real class (Node tests: lib code checks `instanceof` against the
 * real `@prisma/client`) or this one (mobile build: `@prisma/client` is
 * aliased to lib/mobile/prismaShim.ts, which exports these classes).
 */

export interface KnownRequestErrorParams {
  code: string;
  clientVersion: string;
  meta?: Record<string, unknown>;
  batchRequestIdx?: number;
}

export class PrismaClientKnownRequestError extends Error {
  code: string;
  meta?: Record<string, unknown>;
  clientVersion: string;
  batchRequestIdx?: number;

  constructor(message: string, params: KnownRequestErrorParams) {
    super(message);
    this.name = "PrismaClientKnownRequestError";
    this.code = params.code;
    this.meta = params.meta;
    this.clientVersion = params.clientVersion;
    this.batchRequestIdx = params.batchRequestIdx;
  }

  get [Symbol.toStringTag]() {
    return "PrismaClientKnownRequestError";
  }
}

export class PrismaClientValidationError extends Error {
  clientVersion: string;

  constructor(message: string, params: { clientVersion: string }) {
    super(message);
    this.name = "PrismaClientValidationError";
    this.clientVersion = params.clientVersion;
  }

  get [Symbol.toStringTag]() {
    return "PrismaClientValidationError";
  }
}

export type KnownRequestErrorCtor = new (
  message: string,
  params: KnownRequestErrorParams,
) => Error;

export type ValidationErrorCtor = new (
  message: string,
  params: { clientVersion: string },
) => Error;

/** Reported as `clientVersion` on every store error. */
export const STORE_CLIENT_VERSION = "astralsync-store-1";
