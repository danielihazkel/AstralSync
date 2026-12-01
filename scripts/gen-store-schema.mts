/**
 * Offline build: generate lib/mobile/store/schema.generated.ts — the on-device
 * store's model/field/key/relation table — from the generated Prisma client's
 * runtime DMMF, so schema changes (new models, columns, unique keys) reach the
 * mobile store with a regenerate rather than a hand edit. Also writes
 * lib/mobile/prismaEnums.generated.ts (the enum objects @prisma/client exports).
 *
 * Usage: node scripts/gen-store-schema.mts   (after `prisma generate`)
 * lib/mobile/store/store.schema.test.ts fails while the file is stale.
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Prisma } from "@prisma/client";
import {
  buildStoreSchema,
  renderEnumsModule,
  renderSchemaModule,
  type DmmfDocument,
} from "../lib/mobile/store/buildSchema.ts";

const out = fileURLToPath(
  new URL("../lib/mobile/store/schema.generated.ts", import.meta.url),
);
const schema = buildStoreSchema(Prisma.dmmf as unknown as DmmfDocument);
writeFileSync(out, renderSchemaModule(schema));
writeFileSync(
  fileURLToPath(new URL("../lib/mobile/prismaEnums.generated.ts", import.meta.url)),
  renderEnumsModule(schema),
);
console.log(
  `Wrote ${out}: ${Object.keys(schema.models).length} models, ${Object.keys(schema.enums).length} enums.`,
);
