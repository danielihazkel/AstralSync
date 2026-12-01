import { describe, expect, it, vi } from "vitest";
import { createTestDb, TEST_CITIES } from "../testing";
import { memoryAdapter, StorePersister } from "./persistence";
import { storeSchema } from "./schema.generated";
import { Store } from "./store";

const profile = (over: Record<string, unknown> = {}) => ({
  displayName: "Dana",
  birthDate: new Date("1990-05-01T00:00:00Z"),
  birthLat: 32.08,
  birthLng: 34.78,
  tzIana: "Asia/Jerusalem",
  utcOffsetMinutes: 180,
  ...over,
});

describe("store persistence", () => {
  it("round-trips rows, Dates and id counters through the adapter", async () => {
    const a = createTestDb();
    const p = await a.prisma.profile.create({ data: profile({ tagsJson: ["x"] }) });
    const gone = await a.prisma.profile.create({ data: profile() });
    await a.prisma.profile.delete({ where: { id: gone.id } });
    await a.persister.flush();
    expect(a.adapter.saves).toBe(1);

    const b = createTestDb({ adapter: a.adapter });
    const back = await b.prisma.profile.findUnique({ where: { id: p.id } });
    expect(back).toEqual(p);
    expect(back!.createdAt).toBeInstanceOf(Date);
    // The deleted id is not reused after a reload.
    expect((await b.prisma.profile.create({ data: profile() })).id).toBe(3);
  });

  it("saves debounced after a committed write, never mid-transaction", async () => {
    const t = createTestDb();
    await t.prisma.profile.create({ data: profile() });
    await vi.waitFor(() => expect(t.adapter.saves).toBe(1));

    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const tx = t.prisma.$transaction(async (tx) => {
      await tx.profile.create({ data: profile({ displayName: "pending" }) });
      await gate;
    });
    await new Promise((r) => setTimeout(r, 5));
    t.persister.markDirty();
    await t.persister.flush();
    expect(t.adapter.data).not.toContain("pending");
    release();
    await tx;
    await vi.waitFor(() => expect(t.adapter.data).toContain("pending"));
  });

  it("loads older saves: missing columns get defaults, unknown ones are dropped", async () => {
    const legacy = JSON.stringify({
      format: 1,
      savedAt: "2026-01-01T00:00:00.000Z",
      tables: {
        Profile: {
          nextId: 5,
          rows: [
            {
              id: 4,
              displayName: "Old",
              birthDate: { $date: Date.UTC(1980, 0, 2) },
              birthLat: 1,
              birthLng: 2,
              tzIana: "UTC",
              utcOffsetMinutes: 0,
              createdAt: "2025-01-01T00:00:00.000Z",
              removedColumn: true,
            },
          ],
        },
        RemovedModel: { nextId: 1, rows: [{ id: 1 }] },
      },
    });
    const t = createTestDb({ adapter: memoryAdapter(legacy) });
    const [row] = await t.prisma.profile.findMany();
    expect(row).toMatchObject({ id: 4, timeCertainty: "exact", isPrimary: false, tagsJson: null });
    expect(row.birthDate.toISOString()).toBe("1980-01-02T00:00:00.000Z");
    expect(row.createdAt.toISOString()).toBe("2025-01-01T00:00:00.000Z");
    expect(row).not.toHaveProperty("removedColumn");
    expect((await t.prisma.profile.create({ data: profile() })).id).toBe(5);
  });

  it("never persists bundled cities, but keeps app-added ones across reloads", async () => {
    const t = createTestDb();
    expect(await t.prisma.geoCity.count()).toBe(TEST_CITIES.rows.length);
    await t.prisma.geoCity.create({
      data: { geonameId: 999, name: "Imported", asciiName: "Imported", countryCode: "IL", lat: 1, lng: 1, population: 1 },
    });
    await t.persister.flush();
    const saved = JSON.parse(t.adapter.data!) as { tables: Record<string, { rows: unknown[] }> };
    expect(saved.tables.GeoCity.rows).toHaveLength(1);

    const again = createTestDb({ adapter: t.adapter });
    expect(await again.prisma.geoCity.count()).toBe(TEST_CITIES.rows.length + 1);
    expect(await again.prisma.geoCity.findUnique({ where: { geonameId: 999 } })).not.toBeNull();
  });

  it("loads the cities bundle lazily — only when a query can reach GeoCity", async () => {
    const loadCities = vi.fn(async () => []);
    const { createMobileDb } = await import("../db");
    const t = createMobileDb({ adapter: memoryAdapter(), loadCities, window: null });
    await t.prisma.journalEntry.count();
    expect(loadCities).not.toHaveBeenCalled();
    await t.prisma.profile.findMany({ include: { birthCity: true } });
    expect(loadCities).toHaveBeenCalledTimes(1);
  });

  it("flushes on visibilitychange and asks for persistent storage", async () => {
    const store = new Store({ schema: storeSchema });
    const adapter = memoryAdapter();
    const persister = new StorePersister(store, adapter, { debounceMs: 60_000 });
    const doc = Object.assign(new EventTarget(), { visibilityState: "visible" });
    const persist = vi.fn(async () => true);
    const win = Object.assign(new EventTarget(), {
      document: doc,
      navigator: { storage: { persist } },
    }) as unknown as Window;
    const detach = persister.attach(win);
    expect(persist).toHaveBeenCalled();

    store.atomic(() => store.createRow("GeoCity", {
      geonameId: 1, name: "a", asciiName: "a", countryCode: "IL", lat: 0, lng: 0, population: 0,
    }));
    expect(adapter.saves).toBe(0);
    doc.visibilityState = "hidden";
    doc.dispatchEvent(new Event("visibilitychange"));
    await vi.waitFor(() => expect(adapter.saves).toBe(1));
    detach();
    persister.dispose();
  });
});
