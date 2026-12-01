import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => new Map<string, string>());
vi.mock("@/lib/db", () => ({
  prisma: {
    appSetting: {
      findMany: vi.fn(async () =>
        [...store].map(([key, value]) => ({ key, value })),
      ),
      findUnique: vi.fn(async ({ where }: { where: { key: string } }) =>
        store.has(where.key) ? { key: where.key, value: store.get(where.key) } : null,
      ),
      upsert: vi.fn(
        async ({ where, update }: { where: { key: string }; update: { value: string } }) => {
          store.set(where.key, update.value);
        },
      ),
      deleteMany: vi.fn(async ({ where }: { where: { key: string } }) => {
        store.delete(where.key);
      }),
    },
  },
}));

import {
  loadAiSettings,
  loadUiLanguage,
  saveAiSettings,
  saveUiLanguage,
  toPublicAiSettings,
} from "./appSettings";
import { GET, PUT } from "../app/api/settings/ai/route";
import { NextRequest } from "next/server";

beforeEach(() => store.clear());

describe("appSettings", () => {
  it("is null until a provider is chosen in the app", async () => {
    expect(await loadAiSettings()).toBeNull();
    expect(toPublicAiSettings(null)).toEqual({
      provider: null,
      model: "",
      hasKey: false,
      baseUrl: "",
      keyHint: null,
    });
  });

  it("keeps, replaces and clears the key", async () => {
    await saveAiSettings({ provider: "anthropic", model: " m ", apiKey: "sk-ant-12345678" });
    expect(await loadAiSettings()).toEqual({
      provider: "anthropic",
      model: "m",
      apiKey: "sk-ant-12345678",
      baseUrl: "",
    });
    await saveAiSettings({ provider: "openai", model: "g" }); // key omitted ⇒ kept
    expect((await loadAiSettings())?.apiKey).toBe("sk-ant-12345678");
    await saveAiSettings({ provider: "openai", model: "g", apiKey: null });
    expect((await loadAiSettings())?.apiKey).toBe("");
  });

  it("defaults the language to English", async () => {
    expect(await loadUiLanguage()).toBe("en");
    await saveUiLanguage("he");
    expect(await loadUiLanguage()).toBe("he");
  });
});

describe("/api/settings/ai", () => {
  const put = (body: unknown) =>
    PUT(
      new NextRequest("http://localhost/api/settings/ai", {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    );

  it("never returns the key", async () => {
    const res = await put({ provider: "anthropic", model: "claude-opus-5-5", apiKey: "sk-ant-secret-9876" });
    expect(res.status).toBe(200);
    const text = JSON.stringify(await (await GET()).json());
    expect(text).not.toContain("secret");
    expect(JSON.parse(text)).toEqual({
      provider: "anthropic",
      model: "claude-opus-5-5",
      hasKey: true,
      baseUrl: "",
      keyHint: "9876",
    });
  });

  it("rejects an unknown provider and a missing model", async () => {
    expect((await put({ provider: "gemini", model: "x" })).status).toBe(400);
    expect((await put({ provider: "openai", model: "" })).status).toBe(400);
    expect((await put({ provider: "off", model: "" })).status).toBe(200);
  });

  it("saves the address of a custom or Ollama server, and insists on a real one", async () => {
    // Ollama defaults to its usual local port.
    expect((await put({ provider: "ollama", model: "llama3" })).status).toBe(200);
    expect((await (await GET()).json()).baseUrl).toBe("http://localhost:11434");

    expect((await put({ provider: "custom", model: "m" })).status).toBe(400);
    expect((await put({ provider: "custom", model: "m", baseUrl: "ftp://x" })).status).toBe(400);
    expect(
      (await put({ provider: "custom", model: "m", baseUrl: " https://llm.example.test " })).status,
    ).toBe(200);
    const saved = await loadAiSettings();
    expect(saved).toMatchObject({ provider: "custom", baseUrl: "https://llm.example.test", apiKey: "" });
    // No key is needed, and the address is not a secret.
    expect((await (await GET()).json()).hasKey).toBe(false);
  });
});
