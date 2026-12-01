import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it } from "vitest";
import type { prisma as ServerPrisma } from "@/lib/db";
import { escapeLike } from "@/lib/likeQuery";
import { createStoreClient } from "./client";
import type { KnownRequestErrorCtor, ValidationErrorCtor } from "./errors";
import { storeSchema } from "./schema.generated";
import { Store } from "./store";

// Engine-level behaviour of the on-device store against the real generated
// schema, with the real Prisma error classes (what lib code `instanceof`s).

type Db = typeof ServerPrisma;

let clock = 0;
function fresh() {
  clock = Date.UTC(2026, 0, 1);
  const store = new Store({
    schema: storeSchema,
    KnownRequestError: Prisma.PrismaClientKnownRequestError as unknown as KnownRequestErrorCtor,
    ValidationError: Prisma.PrismaClientValidationError as unknown as ValidationErrorCtor,
    now: () => new Date((clock += 1000)),
  });
  return { store, db: createStoreClient(store) as unknown as Db };
}

const profileData = (over: Record<string, unknown> = {}) => ({
  displayName: "Dana",
  birthDate: new Date("1990-05-01T00:00:00Z"),
  birthLat: 32.08,
  birthLng: 34.78,
  tzIana: "Asia/Jerusalem",
  utcOffsetMinutes: 180,
  ...over,
});

const astroData = (profileId: number, version: number) => ({
  profileId,
  version,
  houseSystem: "placidus" as const,
  isSolarChart: false,
  sunSign: "taurus",
  moonSign: "leo",
  placementsJson: { placements: [{ body: "sun", lon: 40.5 }] },
  aspectsJson: [],
  engine: "test",
  engineVersion: "1",
  contentVersion: "1",
});

async function expectCode(p: PromiseLike<unknown>, code: string) {
  const err = await Promise.resolve(p).then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
  expect((err as { code: string }).code).toBe(code);
}

let db: Db;
let store: Store;
beforeEach(() => {
  ({ db, store } = fresh());
});

describe("create / defaults", () => {
  it("assigns autoincrement ids, now() and enum defaults", async () => {
    const a = await db.profile.create({ data: profileData() });
    const b = await db.profile.create({ data: profileData({ displayName: "Yoav" }) });
    expect([a.id, b.id]).toEqual([1, 2]);
    expect(a.timeCertainty).toBe("exact");
    expect(a.isPrimary).toBe(false);
    expect(a.deletedAt).toBeNull();
    expect(a.createdAt).toBeInstanceOf(Date);
    expect(a.birthDate.toISOString()).toBe("1990-05-01T00:00:00.000Z");
  });

  it("keeps ids monotonic after deletes and explicit ids", async () => {
    await db.geoCity.create({
      data: { geonameId: 42, name: "X", asciiName: "X", countryCode: "IL", lat: 0, lng: 0, population: 1 },
    });
    const a = await db.profile.create({ data: profileData() });
    await db.profile.delete({ where: { id: a.id } });
    const b = await db.profile.create({ data: profileData() });
    expect(b.id).toBe(2);
    await db.profile.create({ data: profileData({ id: 10 }) });
    expect((await db.profile.create({ data: profileData() })).id).toBe(11);
  });

  it("sets @updatedAt on create and bumps it on update", async () => {
    const p = await db.profile.create({ data: profileData() });
    const e = await db.journalEntry.create({
      data: { profileId: p.id, entryDate: new Date("2026-01-01"), bodyMd: "hi" },
    });
    const u = await db.journalEntry.update({ where: { id: e.id }, data: { bodyMd: "edited" } });
    expect(u.updatedAt.getTime()).toBeGreaterThan(e.updatedAt.getTime());
    expect(u.createdAt.getTime()).toBe(e.createdAt.getTime());
  });

  it("stores DbNull/JsonNull as null and never aliases JSON values", async () => {
    const p = await db.profile.create({
      data: profileData({ tagsJson: Prisma.DbNull }),
    });
    expect(p.tagsJson).toBeNull();
    const tags = ["a", "b"];
    await db.profile.update({ where: { id: p.id }, data: { tagsJson: tags } });
    tags.push("c");
    const read = await db.profile.findUnique({ where: { id: p.id } });
    expect(read!.tagsJson).toEqual(["a", "b"]);
    (read!.tagsJson as string[]).push("mutated");
    expect((await db.profile.findUnique({ where: { id: p.id } }))!.tagsJson).toEqual(["a", "b"]);
    await db.profile.update({ where: { id: p.id }, data: { tagsJson: Prisma.JsonNull } });
    expect((await db.profile.findUnique({ where: { id: p.id } }))!.tagsJson).toBeNull();
  });

  it("rejects unknown fields, bad enums and missing required fields", async () => {
    await expect(
      db.profile.create({ data: { ...profileData(), bogus: 1 } as never }),
    ).rejects.toBeInstanceOf(Prisma.PrismaClientValidationError);
    await expect(
      db.profile.create({ data: profileData({ timeCertainty: "sometimes" }) as never }),
    ).rejects.toBeInstanceOf(Prisma.PrismaClientValidationError);
    await expect(
      db.profile.create({ data: { displayName: "x" } as never }),
    ).rejects.toBeInstanceOf(Prisma.PrismaClientValidationError);
  });
});

describe("unique keys and errors", () => {
  it("finds by compound unique key and throws P2002 on a duplicate", async () => {
    const p = await db.profile.create({ data: profileData() });
    await db.astroSnapshot.create({ data: astroData(p.id, 1) });
    const hit = await db.astroSnapshot.findUnique({
      where: { profileId_version: { profileId: p.id, version: 1 } },
    });
    expect(hit?.version).toBe(1);
    await expectCode(db.astroSnapshot.create({ data: astroData(p.id, 1) }), "P2002");
  });

  it("matches DateTime parts of compound keys by instant", async () => {
    const p = await db.profile.create({ data: profileData() });
    const key = { profileId: p.id, mode: "western" as const, kind: "day" as const, periodStart: new Date("2026-03-01T00:00:00Z") };
    await db.forecast.create({ data: { ...key, natalVersion: 1, bodyMd: "x" } });
    const row = await db.forecast.findUnique({
      where: { profileId_mode_kind_periodStart_lang: { ...key, periodStart: new Date("2026-03-01T00:00:00Z"), lang: "en" } },
    });
    expect(row?.bodyMd).toBe("x");
    await expectCode(db.forecast.create({ data: { ...key, natalVersion: 2, bodyMd: "y" } }), "P2002");
  });

  it("createMany skips duplicates on request and is atomic otherwise", async () => {
    const p = await db.profile.create({ data: profileData() });
    const q = await db.profile.create({ data: profileData() });
    const rows = [
      { aId: p.id, bId: q.id, kind: "friend" as const },
      { aId: p.id, bId: q.id, kind: "partner" as const },
    ];
    await expectCode(db.relationship.createMany({ data: rows }), "P2002");
    expect(await db.relationship.count()).toBe(0);
    expect((await db.relationship.createMany({ data: rows, skipDuplicates: true })).count).toBe(1);
    expect((await db.relationship.findFirst())?.kind).toBe("friend");
  });

  it("throws P2025 for update/delete of a missing row and *OrThrow reads", async () => {
    await expectCode(db.profile.update({ where: { id: 9 }, data: { displayName: "x" } }), "P2025");
    await expectCode(db.profile.delete({ where: { id: 9 } }), "P2025");
    await expectCode(db.profile.findUniqueOrThrow({ where: { id: 9 } }), "P2025");
    await expectCode(db.profile.findFirstOrThrow({ where: { id: 9 } }), "P2025");
  });

  it("throws P2003 for a dangling foreign key", async () => {
    await expectCode(db.astroSnapshot.create({ data: astroData(77, 1) }), "P2003");
    await expectCode(db.profile.create({ data: profileData({ birthCityGeonameId: 5 }) }), "P2003");
  });

  it("upserts by unique key", async () => {
    const p = await db.profile.create({ data: profileData() });
    const q = await db.profile.create({ data: profileData() });
    const where = { aId_bId: { aId: p.id, bId: q.id } };
    const a = await db.relationship.upsert({ where, create: { aId: p.id, bId: q.id, kind: "friend" }, update: { kind: "partner" } });
    const b = await db.relationship.upsert({ where, create: { aId: p.id, bId: q.id, kind: "friend" }, update: { kind: "partner" } });
    expect([a.kind, b.kind, a.id === b.id]).toEqual(["friend", "partner", true]);
  });
});

describe("filters", () => {
  beforeEach(async () => {
    await db.geoCity.createMany({
      data: [
        { geonameId: 1, name: "São Paulo", asciiName: "Sao Paulo", countryCode: "BR", lat: 0, lng: 0, population: 10 },
        { geonameId: 2, name: "Kraków", asciiName: "Krakow", countryCode: "PL", lat: 0, lng: 0, population: 5 },
        { geonameId: 3, name: "50% Town", asciiName: "50% Town", countryCode: "XX", lat: 0, lng: 0, population: 1 },
        { geonameId: 4, name: "500 Town", asciiName: "500 Town", countryCode: "XX", admin1: "A1", lat: 0, lng: 0, population: 2 },
      ],
    });
  });
  const names = (rows: { name: string }[]) => rows.map((r) => r.name).sort();

  it("contains is case- and accent-insensitive", async () => {
    expect(names(await db.geoCity.findMany({ where: { name: { contains: "SAO" } } }))).toEqual(["São Paulo"]);
    expect(names(await db.geoCity.findMany({ where: { name: { contains: "krakow" } } }))).toEqual(["Kraków"]);
    expect(names(await db.geoCity.findMany({ where: { name: { startsWith: "kra" } } }))).toEqual(["Kraków"]);
    expect(names(await db.geoCity.findMany({ where: { name: { endsWith: "PAULO" } } }))).toEqual(["São Paulo"]);
  });

  it("keeps MySQL LIKE semantics: wildcards unless escaped (lib/likeQuery)", async () => {
    expect(names(await db.geoCity.findMany({ where: { name: { contains: "50%" } } }))).toEqual(["50% Town", "500 Town"]);
    expect(names(await db.geoCity.findMany({ where: { name: { contains: escapeLike("50%") } } }))).toEqual(["50% Town"]);
    expect(names(await db.geoCity.findMany({ where: { name: { contains: "K_ak" } } }))).toEqual(["Kraków"]);
  });

  it("supports in / not / null / OR / NOT / AND / comparisons", async () => {
    expect(names(await db.geoCity.findMany({ where: { geonameId: { in: [1, 3] } } }))).toEqual(["50% Town", "São Paulo"]);
    expect(names(await db.geoCity.findMany({ where: { admin1: { not: null } } }))).toEqual(["500 Town"]);
    expect((await db.geoCity.findMany({ where: { admin1: null } })).length).toBe(3);
    // SQL semantics: `not: value` excludes NULLs.
    expect(names(await db.geoCity.findMany({ where: { admin1: { not: "zz" } } }))).toEqual(["500 Town"]);
    expect(names(await db.geoCity.findMany({ where: { OR: [{ geonameId: 1 }, { countryCode: "PL" }] } }))).toEqual(["Kraków", "São Paulo"]);
    expect(names(await db.geoCity.findMany({ where: { NOT: { countryCode: "XX" } } }))).toEqual(["Kraków", "São Paulo"]);
    expect(names(await db.geoCity.findMany({ where: { AND: [{ population: { gte: 2 } }, { population: { lt: 10 } }] } }))).toEqual(["500 Town", "Kraków"]);
    expect(await db.geoCity.count({ where: { geonameId: { notIn: [1, 2] } } })).toBe(2);
  });

  it("filters through to-one relations two levels deep, and list relations", async () => {
    const live = await db.profile.create({ data: profileData() });
    const gone = await db.profile.create({ data: profileData({ deletedAt: new Date() }) });
    for (const p of [live, gone]) {
      const s = await db.astroSnapshot.create({ data: astroData(p.id, 1) });
      await db.readingArchive.create({
        data: { astroSnapshotId: s.id, bodyMd: `of ${p.id}`, generator: "llm", createdAt: new Date() },
      });
    }
    const rows = await db.readingArchive.findMany({
      where: { astroSnapshot: { profile: { deletedAt: null } } },
    });
    expect(rows.map((r) => r.bodyMd)).toEqual([`of ${live.id}`]);
    expect(await db.readingArchive.count({ where: { astroSnapshot: { is: { profile: { is: { deletedAt: { not: null } } } } } } })).toBe(1);
    expect(await db.profile.count({ where: { astroSnapshots: { some: { version: 1 } } } })).toBe(2);
    expect(await db.profile.count({ where: { journalEntries: { none: {} } } })).toBe(2);
  });
});

describe("ordering, paging, projection", () => {
  it("orders by several keys with MySQL null placement", async () => {
    await db.profile.create({ data: profileData({ displayName: "a" }) });
    await db.profile.create({ data: profileData({ displayName: "b", deletedAt: new Date("2026-01-02") }) });
    await db.profile.create({ data: profileData({ displayName: "c", deletedAt: new Date("2026-01-03") }) });
    const desc = await db.profile.findMany({ orderBy: { deletedAt: "desc" } });
    expect(desc.map((p) => p.displayName)).toEqual(["c", "b", "a"]);
    const asc = await db.profile.findMany({ orderBy: [{ deletedAt: "asc" }, { id: "desc" }] });
    expect(asc.map((p) => p.displayName)).toEqual(["a", "b", "c"]);
    const last = await db.profile.findMany({ orderBy: { deletedAt: { sort: "asc", nulls: "last" } } });
    expect(last.map((p) => p.displayName)).toEqual(["b", "c", "a"]);
  });

  it("pages with cursor + skip like Prisma", async () => {
    const p = await db.profile.create({ data: profileData() });
    const dates = ["2026-01-05", "2026-01-05", "2026-01-04", "2026-01-07", "2026-01-01"];
    for (const d of dates) {
      await db.journalEntry.create({ data: { profileId: p.id, entryDate: new Date(d), bodyMd: d } });
    }
    const orderBy = [{ entryDate: "desc" as const }, { id: "desc" as const }];
    const all = (await db.journalEntry.findMany({ orderBy })).map((e) => e.id);
    const seen: number[] = [];
    let cursor: number | undefined;
    for (;;) {
      const page = await db.journalEntry.findMany({
        orderBy,
        take: 2,
        ...(cursor !== undefined ? { cursor: { id: cursor }, skip: 1 } : {}),
      });
      if (page.length === 0) break;
      seen.push(...page.map((e) => e.id));
      cursor = page[page.length - 1].id;
    }
    expect(seen).toEqual(all);
    expect(all).toEqual([4, 2, 1, 3, 5]);
    expect(await db.journalEntry.findMany({ cursor: { id: 99 }, take: 2 })).toEqual([]);
  });

  it("include/select nest two levels with where/orderBy/take", async () => {
    const p = await db.profile.create({ data: profileData() });
    for (const v of [1, 2, 3]) {
      const s = await db.astroSnapshot.create({ data: astroData(p.id, v) });
      await db.reading.create({ data: { astroSnapshotId: s.id, bodyMd: `r${v}`, generator: "llm" } });
      await db.reading.create({ data: { astroSnapshotId: s.id, bodyMd: `t${v}`, generator: "template" } });
    }
    const withLatest = await db.profile.findUnique({
      where: { id: p.id },
      include: {
        birthCity: true,
        astroSnapshots: {
          orderBy: { version: "desc" },
          take: 2,
          include: { readings: { where: { generator: { in: ["llm"] } } } },
        },
      },
    });
    expect(withLatest!.birthCity).toBeNull();
    expect(withLatest!.astroSnapshots.map((s) => s.version)).toEqual([3, 2]);
    expect(withLatest!.astroSnapshots[0].readings.map((r) => r.bodyMd)).toEqual(["r3"]);

    const picked = await db.reading.findFirst({
      where: { bodyMd: "t2" },
      select: { id: true, astroSnapshot: { select: { version: true, profile: { select: { displayName: true } } } } },
    });
    expect(picked).toEqual({ id: 4, astroSnapshot: { version: 2, profile: { displayName: "Dana" } } });
  });
});

describe("referential actions", () => {
  it("cascades a profile delete through snapshots to readings and archives", async () => {
    const p = await db.profile.create({ data: profileData() });
    const other = await db.profile.create({ data: profileData() });
    const s = await db.astroSnapshot.create({ data: astroData(p.id, 1) });
    await db.astroSnapshot.create({ data: astroData(other.id, 1) });
    await db.reading.create({ data: { astroSnapshotId: s.id, bodyMd: "x", generator: "llm" } });
    await db.readingArchive.create({ data: { astroSnapshotId: s.id, bodyMd: "y", generator: "llm", createdAt: new Date() } });
    await db.journalEntry.create({ data: { profileId: p.id, entryDate: new Date(), bodyMd: "j" } });
    await db.relationship.create({ data: { aId: p.id, bId: other.id, kind: "friend" } });
    await db.profile.delete({ where: { id: p.id } });
    expect(await db.astroSnapshot.count()).toBe(1);
    expect(await db.reading.count()).toBe(0);
    expect(await db.readingArchive.count()).toBe(0);
    expect(await db.journalEntry.count()).toBe(0);
    expect(await db.relationship.count()).toBe(0);
  });

  it("sets an optional FK to null when its target goes", async () => {
    await db.geoCity.create({
      data: { geonameId: 7, name: "X", asciiName: "X", countryCode: "IL", lat: 0, lng: 0, population: 1 },
    });
    const p = await db.profile.create({ data: profileData({ birthCityGeonameId: 7 }) });
    await db.geoCity.delete({ where: { geonameId: 7 } });
    expect((await db.profile.findUnique({ where: { id: p.id } }))!.birthCityGeonameId).toBeNull();
  });
});

describe("transactions", () => {
  it("rolls an interactive transaction back on throw", async () => {
    await expect(
      db.$transaction(async (tx) => {
        await tx.profile.create({ data: profileData() });
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    expect(await db.profile.count()).toBe(0);
  });

  it("rolls back when a statement inside fails with P2002", async () => {
    const p = await db.profile.create({ data: profileData() });
    await db.astroSnapshot.create({ data: astroData(p.id, 1) });
    await expectCode(
      db.$transaction(async (tx) => {
        await tx.profile.update({ where: { id: p.id }, data: { displayName: "changed" } });
        await tx.astroSnapshot.create({ data: astroData(p.id, 1) });
      }),
      "P2002",
    );
    expect((await db.profile.findUnique({ where: { id: p.id } }))!.displayName).toBe("Dana");
  });

  it("runs array transactions atomically and in order", async () => {
    const p = await db.profile.create({ data: profileData() });
    const [a, b] = await db.$transaction([
      db.journalEntry.create({ data: { profileId: p.id, entryDate: new Date(), bodyMd: "1" } }),
      db.journalEntry.count(),
    ]);
    expect([a.bodyMd, b]).toEqual(["1", 1]);
    await expect(
      db.$transaction([
        db.journalEntry.deleteMany({}),
        db.profile.delete({ where: { id: 999 } }),
      ]),
    ).rejects.toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    expect(await db.journalEntry.count()).toBe(1);
  });

  it("is lazy like PrismaPromise", async () => {
    const op = db.profile.create({ data: profileData() });
    expect(store.rows("Profile").length).toBe(0);
    await op;
    expect(store.rows("Profile").length).toBe(1);
  });

  it("holds outside writes until the open transaction commits", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const tx = db.$transaction(async (t) => {
      await t.profile.create({ data: profileData({ displayName: "in-tx" }) });
      await gate;
      throw new Error("abort");
    });
    await new Promise((r) => setTimeout(r, 0));
    const outside = db.profile.create({ data: profileData({ displayName: "outside" }) }).then((x) => x);
    release();
    await expect(tx).rejects.toThrow("abort");
    await outside;
    expect((await db.profile.findMany()).map((p) => p.displayName)).toEqual(["outside"]);
  });

  it("treats raw queries as no-ops", async () => {
    await expect(db.$queryRaw`SELECT id FROM profile WHERE id = ${1} FOR UPDATE`).resolves.toEqual([]);
    await expect(
      db.$transaction(async (tx) => tx.$queryRaw`SELECT 1`),
    ).resolves.toEqual([]);
  });
});
