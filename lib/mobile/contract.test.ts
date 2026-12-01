import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApiFetch } from "./fetchShim";
import { routeTable } from "./routeTable.generated";
import { createTestDb, type TestDb } from "./testing";

/**
 * Contract tests: the REAL lib/ services and app/api route handlers, run
 * against the on-device store instead of MySQL. `@/lib/db` (which lib code
 * also imports as "./db" — the same module) is replaced by the mobile client
 * with its write-once + soft-delete guard; `@/lib/tz` by the offline lookup.
 */

const h = vi.hoisted(() => ({ db: null as TestDb | null }));

vi.mock("@/lib/db", () => ({
  prisma: new Proxy(
    {},
    { get: (_t, prop) => Reflect.get(h.db!.prisma as object, prop) },
  ),
}));
vi.mock("@/lib/tz", async () => import("./tz"));
// The pinned sky is an ephemeris decoration; the cap logic is what's tested.
vi.mock("@/lib/pinnedSky", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/pinnedSky")>()),
  skyForDate: vi.fn(async () => null),
}));

import { MAX_LIFE_EVENTS_PER_PROFILE } from "@/lib/lifeEventMeta";
import { createLifeEvent } from "@/lib/lifeEvents";
import { createJournalEntry, listAllJournalEntries } from "@/lib/journal";
import {
  createProfile,
  editProfile,
  ensureHebrewSnapshot,
  exportProfile,
  getProfileView,
  listProfiles,
  listSnapshotVersions,
} from "@/lib/snapshots";
import {
  archiveReading,
  listTrash,
  purgeProfile,
  restoreLifeEvent,
  restoreProfile,
  restoreReading,
  softDeleteJournalEntry,
  softDeleteLifeEvent,
  softDeleteProfile,
} from "@/lib/trash";
import { profileInputSchema, type ProfileInput } from "@/lib/validation";

const ORIGIN = "http://localhost";
const api = createApiFetch(
  (() => {
    throw new Error("no network in contract tests");
  }) as unknown as typeof fetch,
  { routes: routeTable, origin: ORIGIN },
);

function input(over: Partial<Record<string, unknown>> = {}): ProfileInput {
  return profileInputSchema.parse({
    displayName: "Dana",
    birthDate: "1990-05-01",
    birthTime: "14:30",
    timeCertainty: "exact",
    birthCityGeonameId: 293397,
    birthLat: 32.08088,
    birthLng: 34.78057,
    tzIana: "Asia/Jerusalem",
    houseSystem: "placidus",
    ...over,
  });
}

let db: TestDb;
beforeEach(() => {
  h.db = db = createTestDb();
});

const prisma = () => db.prisma;

describe("profiles and write-once snapshots", () => {
  it("creates v1, versions on a computation edit, keeps history readable", async () => {
    const view = await createProfile(input());
    expect(view.profile.isPrimary).toBe(true);
    expect(view.astro.version).toBe(1);
    expect(view.hebrew).not.toBeNull();

    // Presentational edit: no new version.
    await editProfile(view.profile.id, input({ displayName: "Dana K" }));
    expect((await listSnapshotVersions(view.profile.id)).map((v) => v.version)).toEqual([1]);

    const v2 = await editProfile(view.profile.id, input({ displayName: "Dana K", birthTime: "15:45" }));
    expect(v2!.astro.version).toBe(2);
    const versions = await listSnapshotVersions(view.profile.id);
    expect(versions.map((v) => v.version)).toEqual([2, 1]);
    expect(versions[0].note).toBeTruthy();
    expect((await getProfileView(view.profile.id, 1))!.astro.version).toBe(1);

    const second = await createProfile(input({ displayName: "Yoav" }));
    expect(second.profile.isPrimary).toBe(false);
    expect((await listProfiles()).map((p) => p.displayName)).toEqual(["Dana K", "Yoav"]);
  });

  it("enforces the write-once guard on snapshot models", async () => {
    const { profile } = await createProfile(input());
    await expect(
      prisma().astroSnapshot.updateMany({ where: { profileId: profile.id }, data: { note: "x" } }),
    ).rejects.toThrow(/write-once/);
    await expect(
      prisma().hebrewSnapshot.deleteMany({ where: { profileId: profile.id } }),
    ).rejects.toThrow(/write-once/);
  });

  it("backfills a missing Hebrew snapshot idempotently (P2002 swallowed)", async () => {
    const { profile } = await createProfile(input());
    await ensureHebrewSnapshot(profile.id);
    expect(await prisma().hebrewSnapshot.count()).toBe(1);
  });

  it("rejects an unknown birth city via the GeoCity bundle", async () => {
    await expect(createProfile(input({ birthCityGeonameId: 1 }))).rejects.toThrow();
    expect(await prisma().profile.count()).toBe(0);
  });
});

describe("soft delete → trash → restore → purge", () => {
  it("hides trashed profiles everywhere, restores them, purges with cascades", async () => {
    const { profile, astro } = await createProfile(input());
    const other = await createProfile(input({ displayName: "Yoav" }));
    const entry = await createJournalEntry({ profileId: profile.id, entryDate: "2026-02-01", bodyMd: "note" });
    await prisma().reading.create({
      data: { astroSnapshotId: astro.snapshotId, bodyMd: "# Reading", generator: "llm" },
    });

    expect(await softDeleteProfile(profile.id)).toBe(true);
    expect(await getProfileView(profile.id)).toBeNull();
    expect((await listProfiles()).map((p) => p.id)).toEqual([other.profile.id]);
    expect(await prisma().astroSnapshot.findFirst({ where: { profileId: profile.id } })).toBeNull();
    expect((await listTrash()).profiles.map((p) => p.id)).toEqual([profile.id]);
    expect(await listAllJournalEntries()).toEqual([]);

    expect(await restoreProfile(profile.id)).toBe(true);
    expect((await getProfileView(profile.id))!.profile.displayName).toBe("Dana");
    expect((await listAllJournalEntries()).map((e) => e.id)).toEqual([entry!.id]);

    expect(await purgeProfile(profile.id)).toBe(false); // live profiles are refused
    await softDeleteProfile(profile.id);
    expect(await purgeProfile(profile.id)).toBe(true);
    const store = db.store;
    for (const model of ["AstroSnapshot", "NumeroSnapshot", "HebrewSnapshot", "Reading", "JournalEntry"]) {
      expect(store.rows(model).filter((r) => r.profileId === profile.id || r.astroSnapshotId === astro.snapshotId)).toEqual([]);
    }
    expect(store.rows("Profile").map((r) => r.id)).toEqual([other.profile.id]);
  });

  it("trashes and restores journal entries and readings (slot_taken on P2002)", async () => {
    const { profile, astro } = await createProfile(input());
    const entry = await createJournalEntry({ profileId: profile.id, entryDate: "2026-02-01", bodyMd: "note" });
    expect(await softDeleteJournalEntry(profile.id, entry!.id)).toBe(true);
    expect((await listTrash()).journalEntries.map((e) => e.excerpt)).toEqual(["note"]);

    await prisma().reading.create({
      data: { astroSnapshotId: astro.snapshotId, bodyMd: "first", generator: "llm" },
    });
    const archiveId = await archiveReading(astro.snapshotId, "llm", "en");
    expect((await listTrash()).readings.map((r) => r.excerpt)).toEqual(["first"]);
    await prisma().reading.create({
      data: { astroSnapshotId: astro.snapshotId, bodyMd: "regenerated", generator: "llm" },
    });
    expect(await restoreReading(archiveId!)).toBe("slot_taken");
    expect(await prisma().readingArchive.count()).toBe(1); // rolled back, kept

    // The same conflict through the real route: 409.
    const res = await api(`${ORIGIN}/api/trash`, {
      method: "POST",
      body: JSON.stringify({ action: "restore", kind: "reading", id: archiveId }),
    });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "slot_taken" });
  });
});

describe("journal paging", () => {
  it("walks the global timeline by cursor exactly like the unpaged list", async () => {
    const a = await createProfile(input());
    const b = await createProfile(input({ displayName: "Yoav" }));
    const days = ["2026-01-03", "2026-01-01", "2026-01-03", "2026-01-02", "2026-01-05", "2026-01-04", "2026-01-03"];
    for (const [i, d] of days.entries()) {
      await createJournalEntry({ profileId: (i % 2 ? b : a).profile.id, entryDate: d, bodyMd: `n${i}` });
    }
    const all = await listAllJournalEntries();
    const paged: typeof all = [];
    let cursor: number | undefined;
    for (;;) {
      const page = await listAllJournalEntries({ limit: 3, cursor });
      paged.push(...page);
      if (page.length < 3) break;
      cursor = page[page.length - 1].id;
    }
    expect(paged).toEqual(all);
    expect(all.map((e) => e.entryDate)).toEqual([
      "2026-01-05", "2026-01-04", "2026-01-03", "2026-01-03", "2026-01-03", "2026-01-02", "2026-01-01",
    ]);

    const res = await api(`${ORIGIN}/api/journal?limit=2`);
    expect(res.status).toBe(200);
  });
});

describe("life-event cap", () => {
  it("refuses the event past the cap, in create and in restore", async () => {
    const { profile } = await createProfile(input());
    await prisma().lifeEvent.createMany({
      data: Array.from({ length: MAX_LIFE_EVENTS_PER_PROFILE - 1 }, (_, i) => ({
        profileId: profile.id,
        title: `e${i}`,
        eventDate: new Date(Date.UTC(2000, 0, 1 + i)),
        category: "other" as const,
      })),
    });
    const last = await createLifeEvent({
      profileId: profile.id, title: "last", eventDate: "2020-01-01", precision: "day", category: "career",
    });
    expect(last).toMatchObject({ title: "last" });
    expect(
      await createLifeEvent({ profileId: profile.id, title: "over", eventDate: "2020-01-02", precision: "day", category: "career" }),
    ).toBe("limit");

    const lastId = (last as { id: number }).id;
    expect(await softDeleteLifeEvent(profile.id, lastId)).toBe(true);
    await createLifeEvent({ profileId: profile.id, title: "refill", eventDate: "2020-01-03", precision: "day", category: "career" });
    expect(await restoreLifeEvent(lastId)).toBe("limit");
    expect(await prisma().lifeEvent.count({ where: { profileId: profile.id } })).toBe(MAX_LIFE_EVENTS_PER_PROFILE);
  });
});

describe("export → import round trip (real routes)", () => {
  it("restores a whole bundle into an identical installation", async () => {
    const a = await createProfile(input());
    const b = await createProfile(input({ displayName: "Yoav", birthDate: "1988-11-20", birthCityGeonameId: 2643743, birthLat: 51.50853, birthLng: -0.12574, tzIana: "Europe/London" }));
    await createJournalEntry({ profileId: a.profile.id, entryDate: "2026-01-02", bodyMd: "j", tags: ["x"], mood: "high" });
    await createLifeEvent({ profileId: a.profile.id, title: "Wedding", eventDate: "2015-06-01", precision: "month", category: "marriage" });
    await prisma().reading.create({ data: { astroSnapshotId: a.astro.snapshotId, bodyMd: "r", generator: "llm", modelName: "m" } });
    await prisma().forecast.create({
      data: { profileId: a.profile.id, mode: "western", kind: "day", periodStart: new Date("2026-01-01"), natalVersion: 1, bodyMd: "f" },
    });
    await prisma().relationship.create({ data: { aId: a.profile.id, bId: b.profile.id, kind: "partner", label: "us" } });

    const exported = await (await api(`${ORIGIN}/api/profiles/export`)).json();
    expect(exported.profiles).toHaveLength(2);

    // Import into a fresh installation.
    h.db = db = createTestDb();
    const res = await api(`${ORIGIN}/api/profiles/import`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(exported),
    });
    expect(res.status).toBe(201);
    const { ids } = (await res.json()) as { ids: number[] };
    expect(ids).toHaveLength(2);

    const again = await (await api(`${ORIGIN}/api/profiles/export`)).json();
    // Identical apart from the export timestamps (bundle and per profile).
    const strip = (x: unknown) =>
      JSON.parse(JSON.stringify(x, (k, v) => (k === "exportedAt" ? undefined : v)));
    expect(strip(again)).toEqual(strip(exported));

    // A second import of the same file reports the duplicates (409).
    const dup = await api(`${ORIGIN}/api/profiles/import`, {
      method: "POST",
      body: JSON.stringify(exported),
    });
    expect(dup.status).toBe(409);
  });

  it("single-profile export imports through the per-profile route", async () => {
    const a = await createProfile(input());
    const file = await exportProfile(a.profile.id);
    h.db = db = createTestDb();
    const res = await api(`${ORIGIN}/api/profiles/import`, { method: "POST", body: JSON.stringify(file) });
    expect(res.status).toBe(201);
    expect((await listProfiles()).map((p) => p.displayName)).toEqual(["Dana"]);
  });
});

describe("P2002 surfaces as Prisma's own error class", () => {
  it("is instanceof the real PrismaClientKnownRequestError", async () => {
    const { profile } = await createProfile(input());
    const err = await prisma()
      .forecast.createMany({
        data: [0, 1].map(() => ({
          profileId: profile.id, mode: "western" as const, kind: "day" as const,
          periodStart: new Date("2026-01-01"), natalVersion: 1, bodyMd: "x",
        })),
      })
      .then(() => null, (e: unknown) => e);
    expect(err).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    expect((err as Prisma.PrismaClientKnownRequestError).code).toBe("P2002");
  });
});

describe("city search (real /api/cities route)", () => {
  const search = async (q: string) => {
    const res = await api(`${ORIGIN}/api/cities?q=${encodeURIComponent(q)}`);
    expect(res.status).toBe(200);
    return ((await res.json()) as { cities: { name: string; tzIana: string }[] }).cities;
  };

  it("matches case- and accent-insensitively, ranked, with precomputed zones", async () => {
    expect((await search("sao")).map((c) => [c.name, c.tzIana])).toEqual([["São Paulo", "America/Sao_Paulo"]]);
    expect((await search("KRAKÓW")).map((c) => c.name)).toEqual(["Kraków"]);
    expect((await search("new")).map((c) => c.name)).toEqual(["New York City", "Newark"]);
    expect((await search("york")).map((c) => c.name)).toEqual(["New York City"]);
  });

  it("treats LIKE wildcards in the query literally", async () => {
    expect(await search("%%")).toEqual([]);
    expect(await search("N_w")).toEqual([]);
  });
});
