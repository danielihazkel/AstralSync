/**
 * `next/server` for the offline build (alias target): the route handlers run
 * in the page via lib/mobile/fetchShim.ts, so NextRequest/NextResponse must
 * be plain Web Request/Response subclasses. Covers what app/api uses —
 * `req.nextUrl`, `NextResponse.json` — plus the common neighbours.
 */

export class NextRequest extends Request {
  readonly nextUrl: URL;

  constructor(input: RequestInfo | URL, init?: RequestInit) {
    super(input, init);
    this.nextUrl = new URL(this.url);
  }

  /** Minimal read-only cookie view over the Cookie header. */
  get cookies() {
    const header = this.headers.get("cookie") ?? "";
    const jar = new Map<string, string>();
    for (const part of header.split(";")) {
      const i = part.indexOf("=");
      if (i > 0) jar.set(part.slice(0, i).trim(), decodeURIComponent(part.slice(i + 1).trim()));
    }
    return {
      get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      has: (name: string) => jar.has(name),
    };
  }
}

export class NextResponse<Body = unknown> extends Response {
  /** Phantom marker so `NextResponse<T>` stays generic like Next's. */
  declare readonly __body?: Body;

  static json<T>(body: T, init?: ResponseInit): NextResponse<T> {
    const headers = new Headers(init?.headers);
    if (!headers.has("content-type")) headers.set("content-type", "application/json");
    return new NextResponse<T>(JSON.stringify(body), { ...init, headers });
  }

  static redirect(url: string | URL, init?: number | ResponseInit): NextResponse {
    const status = typeof init === "number" ? init : (init?.status ?? 307);
    const headers = new Headers(typeof init === "object" ? init.headers : undefined);
    headers.set("location", String(url));
    return new NextResponse(null, { status, headers });
  }

  static next(init?: ResponseInit): NextResponse {
    return new NextResponse(null, init);
  }
}

/** `after()` — run once the response is handed back. */
export function after(task: Promise<unknown> | (() => unknown)): void {
  setTimeout(() => {
    void Promise.resolve(typeof task === "function" ? task() : task).catch((e) =>
      console.error("after() task failed", e),
    );
  }, 0);
}

/** `connection()` — a no-op marker for dynamic rendering. */
export async function connection(): Promise<void> {}

export function userAgent(req: { headers: Headers }) {
  return { ua: req.headers.get("user-agent") ?? "", isBot: false };
}
