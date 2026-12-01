import { describe, expect, it, vi } from "vitest";
import { createApiFetch, installFetchShim } from "./fetchShim";
import { NextRequest, NextResponse } from "./nextServerShim";
import type { RouteEntry, RouteParams } from "./routeMatch";

const ORIGIN = "http://localhost";

type Ctx = { params: Promise<RouteParams> };

function table(): RouteEntry[] {
  return [
    {
      pattern: "/api/profiles/[id]",
      load: async () => ({
        GET: async (req: NextRequest, { params }: Ctx) =>
          NextResponse.json({ route: "dynamic", ...(await params), q: req.nextUrl.searchParams.get("q") }),
        DELETE: async () => new Response(null, { status: 204 }),
      }),
    },
    {
      pattern: "/api/profiles/export",
      load: async () => ({ GET: async () => NextResponse.json({ route: "static" }) }),
    },
    {
      pattern: "/api/profiles/[id]/journal/[entryId]",
      load: async () => ({
        PUT: async (req: NextRequest, { params }: Ctx) =>
          NextResponse.json({
            params: await params,
            body: await req.json(),
            length: req.headers.get("content-length"),
          }),
      }),
    },
    {
      pattern: "/api/stream",
      load: async () => ({
        POST: async () => {
          const enc = new TextEncoder();
          const body = new ReadableStream<Uint8Array>({
            start(c) {
              c.enqueue(enc.encode("event: a\n\n"));
              c.enqueue(enc.encode("event: b\n\n"));
              c.close();
            },
          });
          return new Response(body, { headers: { "content-type": "text/event-stream" } });
        },
      }),
    },
    {
      pattern: "/api/boom",
      load: async () => ({
        GET: async () => {
          throw new Error("kaput");
        },
      }),
    },
    {
      pattern: "/api/docs/[...slug]",
      load: async () => ({
        GET: async (_req: Request, { params }: Ctx) => NextResponse.json(await params),
      }),
    },
  ];
}

function setup() {
  const real = vi.fn(async () => new Response("real"));
  const onError = vi.fn();
  const f = createApiFetch(real as unknown as typeof fetch, { routes: table(), origin: ORIGIN, onError });
  return { f, real, onError };
}

describe("in-page API fetch", () => {
  it("prefers static segments and decodes params", async () => {
    const { f } = setup();
    expect(await (await f("/api/profiles/export")).json()).toEqual({ route: "static" });
    expect(await (await f("/api/profiles/7?q=a%20b")).json()).toEqual({ route: "dynamic", id: "7", q: "a b" });
    expect(await (await f("/api/docs/a/b%2Fc")).json()).toEqual({ slug: ["a", "b/c"] });
  });

  it("passes method, JSON body, content-length and nested params", async () => {
    const { f } = setup();
    const res = await f(`${ORIGIN}/api/profiles/3/journal/9`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ bodyMd: "héllo" }),
    });
    expect(await res.json()).toEqual({
      params: { id: "3", entryId: "9" },
      body: { bodyMd: "héllo" },
      length: "19",
    });
  });

  it("accepts Request objects", async () => {
    const { f } = setup();
    const res = await f(new Request(`${ORIGIN}/api/profiles/5`, { method: "DELETE" }));
    expect(res.status).toBe(204);
  });

  it("streams handler bodies through", async () => {
    const { f } = setup();
    const res = await f("/api/stream", { method: "POST" });
    expect(res.headers.get("content-type")).toBe("text/event-stream");
    expect(await res.text()).toBe("event: a\n\nevent: b\n\n");
  });

  it("answers 404 / 405 / HEAD / OPTIONS like Next", async () => {
    const { f } = setup();
    expect((await f("/api/nope")).status).toBe(404);
    const res405 = await f("/api/profiles/export", { method: "POST" });
    expect(res405.status).toBe(405);
    expect(res405.headers.get("allow")).toBe("GET");
    const head = await f("/api/profiles/export", { method: "HEAD" });
    expect([head.status, await head.text()]).toEqual([200, ""]);
    expect((await f("/api/profiles/1", { method: "OPTIONS" })).status).toBe(204);
  });

  it("turns a thrown handler into a 500", async () => {
    const { f, onError } = setup();
    const res = await f("/api/boom");
    expect(res.status).toBe(500);
    expect(onError).toHaveBeenCalled();
  });

  it("leaves non-API and cross-origin URLs to the real fetch", async () => {
    const { f, real } = setup();
    expect(await (await f("/data/cities.json")).text()).toBe("real");
    expect(await (await f("https://example.com/api/profiles/1")).text()).toBe("real");
    expect(real).toHaveBeenCalledTimes(2);
  });

  it("installs on a target and uninstalls", async () => {
    const real = vi.fn(async () => new Response("real"));
    const target = { fetch: real as unknown as typeof fetch, location: { href: `${ORIGIN}/`, origin: ORIGIN } };
    const uninstall = await installFetchShim({ target, routes: table() });
    expect(await (await target.fetch("/api/profiles/export")).json()).toEqual({ route: "static" });
    uninstall();
    expect(target.fetch).toBe(real);
  });
});
