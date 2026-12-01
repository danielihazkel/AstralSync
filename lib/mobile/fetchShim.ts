import { NextRequest } from "./nextServerShim";
import {
  createRouteMatcher,
  type HttpMethod,
  type RouteEntry,
  type RouteHandler,
} from "./routeMatch";

/**
 * In-page API for the offline build: `fetch('/api/…')` is dispatched to the
 * same app/api route-handler modules the server build runs, in-process —
 * NextRequest-like request in (with `nextUrl`), `{ params: Promise }` as the
 * second argument, the handler's Response (streaming bodies included) out.
 * Every other URL goes to the real fetch untouched.
 */

export interface FetchShimOptions {
  /** Route table; default: the generated one (lazy imports). */
  routes?: RouteEntry[];
  /** Target to patch; default: globalThis. */
  target?: { fetch: typeof fetch; location?: { href: string; origin: string } };
  /** Origin the API is served from; default: target.location.origin. */
  origin?: string;
  /** Handler errors (default: console.error). */
  onError?: (e: unknown, req: Request) => void;
}

const METHODS = new Set<HttpMethod>(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]);

function json(status: number, body: unknown, headers?: HeadersInit): Response {
  const h = new Headers(headers);
  h.set("content-type", "application/json");
  return new Response(JSON.stringify(body), { status, headers: h });
}

/** Build the dispatcher (exported for tests); `realFetch` serves non-API URLs. */
export function createApiFetch(
  realFetch: typeof fetch,
  opts: { routes: RouteEntry[]; origin: string; onError?: FetchShimOptions["onError"] },
): typeof fetch {
  const match = createRouteMatcher(opts.routes);
  const apiOrigin = new URL(opts.origin).origin;

  return async function apiFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    const isRequest = typeof Request !== "undefined" && input instanceof Request;
    const url = new URL(isRequest ? (input as Request).url : String(input), apiOrigin);
    if (url.origin !== apiOrigin || !url.pathname.startsWith("/api/")) {
      return realFetch(input, init);
    }

    const found = match(url.pathname);
    if (!found) return json(404, { error: "not_found" });

    const method = (init?.method ?? (isRequest ? (input as Request).method : "GET")).toUpperCase() as HttpMethod;
    const mod = await found.entry.load();
    let handler = METHODS.has(method) ? mod[method] : undefined;
    let stripBody = false;
    if (typeof handler !== "function" && method === "HEAD" && typeof mod.GET === "function") {
      handler = mod.GET;
      stripBody = true;
    }
    if (typeof handler !== "function") {
      const allow = [...METHODS].filter((m) => typeof mod[m] === "function").join(", ");
      if (method === "OPTIONS") return new Response(null, { status: 204, headers: { allow } });
      return new Response(null, { status: 405, headers: { allow } });
    }

    const reqInit: RequestInit & { duplex?: "half" } = { ...init, method };
    if (init?.body != null) {
      const headers = new Headers(init.headers);
      if (typeof init.body === "string" && !headers.has("content-length")) {
        headers.set("content-length", String(new TextEncoder().encode(init.body).length));
      }
      reqInit.headers = headers;
      if (typeof ReadableStream !== "undefined" && init.body instanceof ReadableStream) {
        reqInit.duplex = "half";
      }
    }
    const req = isRequest
      ? new NextRequest(input as Request, reqInit)
      : new NextRequest(url.href, reqInit);

    let res: Response;
    try {
      res = await (handler as RouteHandler)(req, { params: Promise.resolve(found.params) });
    } catch (e) {
      (opts.onError ?? ((err) => console.error(`API ${method} ${url.pathname} failed`, err)))(e, req);
      return json(500, { error: "internal_error" });
    }
    if (!(res instanceof Response)) {
      return json(500, { error: "internal_error" });
    }
    return stripBody ? new Response(null, { status: res.status, headers: res.headers }) : res;
  };
}

/** Patch `fetch` so `/api/*` runs in-page. Returns an uninstaller. */
export async function installFetchShim(opts: FetchShimOptions = {}): Promise<() => void> {
  const target = opts.target ?? (globalThis as unknown as NonNullable<FetchShimOptions["target"]>);
  const origin = opts.origin ?? target.location?.origin;
  if (!origin) throw new Error("installFetchShim: no origin (pass `origin` outside a browser)");
  const routes = opts.routes ?? (await import("./routeTable.generated")).routeTable;
  const original = target.fetch;
  target.fetch = createApiFetch(original.bind(target), { routes, origin, onError: opts.onError });
  return () => {
    target.fetch = original;
  };
}
