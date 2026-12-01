import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { routeTable } from "./routeTable.generated";
import {
  buildStoreSchema,
  renderEnumsModule,
  renderSchemaModule,
  type DmmfDocument,
} from "./store/buildSchema";
import { storeSchema } from "./store/schema.generated";

// Drift guards: the generated files must match the Prisma schema and the
// app/api tree. When one fails, regenerate:
//   node scripts/gen-store-schema.mts    (after prisma generate)
//   node scripts/gen-route-table.mts

const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1"));
const read = (rel: string) => readFileSync(path.join(here, rel), "utf8").replace(/\r\n/g, "\n");

describe("generated mobile tables", () => {
  const fresh = buildStoreSchema(Prisma.dmmf as unknown as DmmfDocument);

  it("schema.generated.ts matches Prisma.dmmf", () => {
    expect(storeSchema).toEqual(fresh);
    expect(read("store/schema.generated.ts")).toBe(renderSchemaModule(fresh));
  });

  it("prismaEnums.generated.ts matches the schema enums", () => {
    expect(read("prismaEnums.generated.ts")).toBe(renderEnumsModule(fresh));
  });

  it("names compound unique keys the way Prisma's where-input does", () => {
    expect(storeSchema.models.AstroSnapshot.uniques.map((u) => u.name)).toContain("profileId_version");
    expect(storeSchema.models.Forecast.uniques.map((u) => u.name)).toContain(
      "profileId_mode_kind_periodStart_lang",
    );
  });

  it("routeTable.generated.ts lists every app/api route", () => {
    const apiDir = path.join(here, "..", "..", "app", "api");
    const walk = (dir: string, rel: string[] = []): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
        d.isDirectory()
          ? walk(path.join(dir, d.name), [...rel, d.name])
          : d.name === "route.ts"
            ? [["", "api", ...rel].join("/")]
            : [],
      );
    expect(routeTable.map((r) => r.pattern).sort()).toEqual(walk(apiDir).sort());
  });
});
