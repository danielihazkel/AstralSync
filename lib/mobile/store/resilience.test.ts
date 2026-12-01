import { describe, expect, it, vi } from "vitest";
import { memorySecretStore } from "../../native/secretStore";
import { createMobileDb } from "../db";
import {
  CORRUPT_SLOT,
  memoryAdapter,
  PREVIOUS_SLOT,
  StoreCorruptError,
  StorePersister,
  type PersistStatus,
} from "./persistence";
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

function db(opts: Parameters<typeof createMobileDb>[0] = {}) {
  const adapter = (opts.adapter as ReturnType<typeof memoryAdapter>) ?? memoryAdapter();
  const statuses: PersistStatus[] = [];
  const made = createMobileDb({
    adapter,
    loadCities: async () => [],
    window: null,
    debounceMs: 0,
    secrets: null,
    onStatus: (s) => statuses.push(s),
    ...opts,
  });
  return { ...made, adapter, statuses };
}

describe("previous save", () => {
  it("keeps the document a session started from, once, on its first write", async () => {
    const a = db();
    await a.prisma.profile.create({ data: profile() });
    await a.persister.flush();
    // A first-ever session has nothing to keep.
    expect(a.adapter.slots.has(PREVIOUS_SLOT)).toBe(false);
    const firstSave = a.adapter.data!;

    const b = db({ adapter: a.adapter });
    await b.prisma.profile.create({ data: profile({ displayName: "Noa" }) });
    await b.persister.flush();
    expect(b.adapter.slots.get(PREVIOUS_SLOT)).toBe(firstSave);

    // Later writes of the same session leave the fallback alone.
    await b.prisma.profile.create({ data: profile({ displayName: "Omer" }) });
    await b.persister.flush();
    expect(b.adapter.slots.get(PREVIOUS_SLOT)).toBe(firstSave);
    expect(b.adapter.data).toContain("Omer");
  });
});

describe("an unreadable save", () => {
  it("falls back to the previous save and sets the bad one aside", async () => {
    const a = db();
    await a.prisma.profile.create({ data: profile() });
    await a.persister.flush();
    const good = a.adapter.data!;

    const adapter = memoryAdapter("{ this is not json");
    adapter.slots.set(PREVIOUS_SLOT, good);
    const b = db({ adapter });
    expect(await b.prisma.profile.count()).toBe(1);
    expect(adapter.slots.get(CORRUPT_SLOT)).toBe("{ this is not json");
    expect(b.persister.status.recovered).toBe(true);
    // The recovered state replaces the unreadable main document.
    await b.persister.flush();
    expect(JSON.parse(adapter.data!).tables.Profile.rows).toHaveLength(1);
  });

  it("refuses to overwrite it when there is nothing to fall back on", async () => {
    const adapter = memoryAdapter('{"format":1,"tables":{"Profile":{"rows":"oops"}}}');
    const b = db({ adapter });
    await expect(b.prisma.profile.count()).rejects.toBeInstanceOf(StoreCorruptError);
    // Every later call fails the same way, and nothing is written.
    await expect(b.prisma.profile.count()).rejects.toBeInstanceOf(StoreCorruptError);
    b.persister.markDirty();
    await b.persister.flush();
    expect(adapter.saves).toBe(0);
    expect(b.persister.status.blocked).toBe(true);
    expect(b.persister.corruptData).toContain("oops");
    expect(adapter.slots.get(CORRUPT_SLOT)).toContain("oops");
  });

  it("leaves the store untouched by a half-readable document", async () => {
    const store = new Store({ schema: storeSchema });
    const persister = new StorePersister(
      store,
      memoryAdapter(
        JSON.stringify({
          format: 1,
          tables: {
            Profile: { nextId: 2, rows: [{ id: 1, displayName: "Half" }] },
            JournalEntry: { nextId: 1, rows: [null] },
          },
        }),
      ),
    );
    await expect(persister.load()).rejects.toBeInstanceOf(StoreCorruptError);
    expect(store.rows("Profile")).toHaveLength(0);
    persister.dispose();
  });

  it("can start empty, keeping the bad document set aside", async () => {
    const adapter = memoryAdapter("garbage");
    const b = db({ adapter });
    await expect(b.prisma.profile.count()).rejects.toBeInstanceOf(StoreCorruptError);
    await b.persister.startEmpty();
    expect(await b.prisma.profile.count()).toBe(0);
    await b.prisma.profile.create({ data: profile() });
    await b.persister.flush();
    expect(JSON.parse(adapter.data!).tables.Profile.rows).toHaveLength(1);
    expect(adapter.slots.get(CORRUPT_SLOT)).toBe("garbage");
  });
});

describe("a failing write", () => {
  it("is reported, retried, and reported again once it works", async () => {
    const store = new Store({ schema: storeSchema });
    const adapter = memoryAdapter();
    let fail = true;
    const realSave = adapter.save;
    adapter.save = async (data, slot) => {
      if (fail) throw new Error("disk full");
      return realSave(data, slot);
    };
    const statuses: PersistStatus[] = [];
    const onError = vi.fn();
    const persister = new StorePersister(store, adapter, {
      debounceMs: 0,
      retryBaseMs: 5,
      onError,
      onStatus: (s) => statuses.push(s),
    });
    store.atomic(() =>
      store.createRow("GeoCity", {
        geonameId: 1, name: "a", asciiName: "a", countryCode: "IL", lat: 0, lng: 0, population: 0,
      }),
    );
    await vi.waitFor(() => expect(persister.status.failing).toBe(true));
    expect(onError).toHaveBeenCalled();
    fail = false;
    await vi.waitFor(() => expect(persister.status.failing).toBe(false));
    expect(adapter.saves).toBe(1);
    expect(persister.status.lastSavedAt).toBeInstanceOf(Date);
    expect(statuses.some((s) => s.failing)).toBe(true);
    persister.dispose();
  });
});

describe("secret settings", () => {
  const KEY = "llm.apiKey";
  const setKey = (prisma: ReturnType<typeof db>["prisma"], value: string) =>
    prisma.appSetting.upsert({
      where: { key: KEY },
      create: { key: KEY, value },
      update: { value },
    });

  it("stay out of the saved document and come back from the secret store", async () => {
    const secrets = memorySecretStore();
    const a = db({ secrets });
    await setKey(a.prisma, "sk-test-123456");
    await a.prisma.appSetting.create({ data: { key: "ui.language", value: "he" } });
    await a.persister.flush();
    expect(a.adapter.data).not.toContain("sk-test-123456");
    expect(a.adapter.data).toContain("ui.language");
    await vi.waitFor(() => expect(secrets.values.get(KEY)).toBe("sk-test-123456"));

    const b = db({ adapter: a.adapter, secrets });
    const row = await b.prisma.appSetting.findUnique({ where: { key: KEY } });
    expect(row?.value).toBe("sk-test-123456");
  });

  it("follow an update and a removal", async () => {
    const secrets = memorySecretStore();
    const a = db({ secrets });
    await setKey(a.prisma, "first-key-0001");
    await setKey(a.prisma, "second-key-0002");
    await vi.waitFor(() => expect(secrets.values.get(KEY)).toBe("second-key-0002"));
    await a.prisma.appSetting.deleteMany({ where: { key: KEY } });
    await vi.waitFor(() => expect(secrets.values.has(KEY)).toBe(false));
  });

  it("move out of a document saved before they were split off", async () => {
    const legacy = db();
    await setKey(legacy.prisma, "old-plain-key-9999");
    await legacy.persister.flush();
    expect(legacy.adapter.data).toContain("old-plain-key-9999");

    const secrets = memorySecretStore();
    const b = db({ adapter: legacy.adapter, secrets });
    expect((await b.prisma.appSetting.findUnique({ where: { key: KEY } }))?.value).toBe(
      "old-plain-key-9999",
    );
    expect(secrets.values.get(KEY)).toBe("old-plain-key-9999");
    await b.persister.flush();
    expect(b.adapter.data).not.toContain("old-plain-key-9999");
  });

  it("are kept with the app data when the secret store refuses them", async () => {
    const secrets = memorySecretStore();
    secrets.failWrites = true;
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const a = db({ secrets });
    await setKey(a.prisma, "must-not-be-lost-1");
    await vi.waitFor(() => expect(a.adapter.data ?? "").toContain("must-not-be-lost-1"));
    quiet.mockRestore();
  });
});
