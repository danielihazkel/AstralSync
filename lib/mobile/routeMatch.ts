/**
 * App Router route-pattern matching for the in-page API dispatcher: static
 * segments beat dynamic ones ("/api/profiles/export" before
 * "/api/profiles/[id]"), single dynamic beats catch-all, as in Next.
 */

export type HttpMethod = "GET" | "HEAD" | "POST" | "PUT" | "PATCH" | "DELETE" | "OPTIONS";

export type RouteParams = Record<string, string | string[]>;

export type RouteHandler = (
  req: Request,
  ctx: { params: Promise<RouteParams> },
) => Response | Promise<Response>;

export type RouteModule = Partial<Record<HttpMethod, unknown>>;

export interface RouteEntry {
  pattern: string;
  load: () => Promise<RouteModule>;
}

type Segment =
  | { kind: "static"; value: string }
  | { kind: "dynamic"; name: string }
  | { kind: "catchAll"; name: string; optional: boolean };

interface CompiledRoute {
  entry: RouteEntry;
  segments: Segment[];
}

function compile(pattern: string): Segment[] {
  return pattern
    .split("/")
    .filter(Boolean)
    .map((s): Segment => {
      let m = /^\[\[\.\.\.(\w+)\]\]$/.exec(s);
      if (m) return { kind: "catchAll", name: m[1], optional: true };
      m = /^\[\.\.\.(\w+)\]$/.exec(s);
      if (m) return { kind: "catchAll", name: m[1], optional: false };
      m = /^\[(\w+)\]$/.exec(s);
      if (m) return { kind: "dynamic", name: m[1] };
      return { kind: "static", value: s };
    });
}

const RANK = { static: 0, dynamic: 1, catchAll: 2 } as const;

function specificity(a: CompiledRoute, b: CompiledRoute): number {
  const n = Math.max(a.segments.length, b.segments.length);
  for (let i = 0; i < n; i++) {
    const x = a.segments[i];
    const y = b.segments[i];
    if (!x || !y) return x ? -1 : 1;
    const d = RANK[x.kind] - RANK[y.kind];
    if (d !== 0) return d;
  }
  return 0;
}

export interface RouteMatch {
  entry: RouteEntry;
  params: RouteParams;
}

export function createRouteMatcher(table: RouteEntry[]): (pathname: string) => RouteMatch | null {
  const routes = table
    .map((entry) => ({ entry, segments: compile(entry.pattern) }))
    .sort(specificity);

  return (pathname) => {
    let parts: string[];
    try {
      parts = pathname.split("/").filter(Boolean).map(decodeURIComponent);
    } catch {
      return null;
    }
    for (const r of routes) {
      const params: RouteParams = {};
      let ok = true;
      let i = 0;
      for (const seg of r.segments) {
        if (seg.kind === "catchAll") {
          const rest = parts.slice(i);
          if (rest.length === 0 && !seg.optional) ok = false;
          else if (rest.length > 0) params[seg.name] = rest;
          i = parts.length;
          break;
        }
        const part = parts[i++];
        if (part === undefined) {
          ok = false;
          break;
        }
        if (seg.kind === "static") {
          if (seg.value !== part) {
            ok = false;
            break;
          }
        } else params[seg.name] = part;
      }
      if (ok && i === parts.length) return { entry: r.entry, params };
    }
    return null;
  };
}
