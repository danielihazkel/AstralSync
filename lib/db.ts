import { PrismaClient } from "@prisma/client";
import { guardQueryArgs } from "./softDelete";

// The write-once snapshot guard and the soft-delete narrowing live in
// lib/softDelete.ts as one pure function, so the on-device store of the
// offline build (lib/mobile/db.ts) wraps its client with exactly the same
// rules as this Prisma extension.
function buildClient() {
  return new PrismaClient().$extends({
    query: {
      $allModels: {
        $allOperations({ model, operation, args, query }) {
          return query(guardQueryArgs(model, operation, args) as typeof args);
        },
      },
    },
  });
}

// Singleton so Next.js dev-mode hot reload doesn't exhaust MySQL connections.
const globalForPrisma = globalThis as unknown as {
  prisma?: ReturnType<typeof buildClient>;
};

export const prisma = globalForPrisma.prisma ?? buildClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
