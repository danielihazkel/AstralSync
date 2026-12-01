import type { ContentCategory, ContentEntry, ContentIndex } from "../content";

/**
 * The interpretation library for the offline build. lib/content.ts reads
 * `content/<locale>/**.md` synchronously with `node:fs`; on device the same
 * tree comes from public/data/content.json (scripts/build-mobile-data.mts,
 * parsed and key-checked at build time with lib/content.ts's own parser).
 *
 * Two ways to consume it:
 *  - unchanged lib/content.ts: alias `node:fs`/`fs` and `node:path`/`path`
 *    to lib/mobile/shims/{fs,path}.ts, which serve this bundle as a virtual
 *    read-only `content/` tree — the parser, key check and per-root cache
 *    all still run;
 *  - directly: `contentIndexFromBundle(locale)`.
 * Either way the bundle must be loaded (`await loadContentBundle()`) before
 * the first `loadContentIndex()` call, which is synchronous.
 */

export interface ContentBundleEntry {
  /** Root-relative path, "planet_in_sign/sun-aries.md". */
  path: string;
  key: string;
  title: string;
  essence: string | null;
  bodyMd: string;
}

export interface ContentBundle {
  format: 1;
  /** CONTENT_VERSION at build time. */
  version: string;
  locales: Record<string, ContentBundleEntry[]>;
}

export const CONTENT_URL = "/data/content.json";

let bundle: ContentBundle | null = null;
let loading: Promise<ContentBundle> | null = null;
let tree: VirtualTree | null = null;

export function setContentBundle(b: ContentBundle | null): void {
  if (b && b.format !== 1) throw new Error(`Unsupported content bundle format ${b.format}`);
  bundle = b;
  tree = null;
}

export function getContentBundle(): ContentBundle {
  if (!bundle) {
    throw new Error("Content bundle not loaded — await loadContentBundle() at startup");
  }
  return bundle;
}

export function loadContentBundle(
  url: string = CONTENT_URL,
  fetchImpl: typeof fetch = globalThis.fetch.bind(globalThis),
): Promise<ContentBundle> {
  if (bundle) return Promise.resolve(bundle);
  loading ??= fetchImpl(url)
    .then(async (res) => {
      if (!res.ok) throw new Error(`Content bundle ${url}: HTTP ${res.status}`);
      const b = (await res.json()) as ContentBundle;
      setContentBundle(b);
      return b;
    })
    .catch((e) => {
      loading = null;
      throw e;
    });
  return loading;
}

/** The entry file text lib/content.ts's parser expects (flat frontmatter). */
export function entryFileText(e: ContentBundleEntry): string {
  const front = [`key: ${e.key}`, `title: ${e.title}`];
  if (e.essence !== null) front.push(`essence: ${e.essence}`);
  return `---\n${front.join("\n")}\n---\n${e.bodyMd}\n`;
}

/** A ContentIndex straight from the bundle (no parser round trip). */
export function contentIndexFromBundle(locale: string): ContentIndex {
  const b = getContentBundle();
  const entries = new Map<string, ContentEntry>();
  for (const e of b.locales[locale] ?? []) {
    entries.set(e.key, {
      key: e.key,
      category: e.key.split("/")[0] as ContentCategory,
      title: e.title,
      essence: e.essence,
      bodyMd: e.bodyMd,
    });
  }
  return { version: b.version, entries };
}

// --- virtual content/ tree (backs lib/mobile/shims/fs.ts) --------------------

interface VirtualTree {
  files: Map<string, ContentBundleEntry>;
  dirs: Map<string, Set<string>>;
  pattern: RegExp;
}

function buildTree(b: ContentBundle): VirtualTree {
  const files = new Map<string, ContentBundleEntry>();
  const dirs = new Map<string, Set<string>>();
  const addChild = (dir: string, name: string) => {
    let set = dirs.get(dir);
    if (!set) dirs.set(dir, (set = new Set()));
    set.add(name);
  };
  for (const [locale, entries] of Object.entries(b.locales)) {
    addChild("content", locale);
    for (const e of entries) {
      const parts = `${locale}/${e.path}`.split("/");
      let dir = "content";
      for (let i = 0; i < parts.length; i++) {
        addChild(dir, parts[i]);
        dir = `${dir}/${parts[i]}`;
      }
      files.set(dir, e);
    }
  }
  const locales = Object.keys(b.locales).map((l) => l.replace(/[^\w-]/g, "")).join("|");
  return {
    files,
    dirs,
    pattern: new RegExp(`(?:^|/)(content(?:/(?:${locales})(?:/.*)?)?)$`),
  };
}

/** Absolute or cwd-relative path → "content/<locale>/…", or null. */
function virtualPath(p: string): string | null {
  tree ??= buildTree(getContentBundle());
  const norm = p.replace(/\\/g, "/").replace(/\/+$/, "");
  const m = tree.pattern.exec(norm);
  return m ? m[1] : null;
}

function enoent(op: string, p: string): Error {
  return Object.assign(new Error(`ENOENT: no such file or directory, ${op} '${p}'`), {
    code: "ENOENT",
  });
}

export interface VirtualDirent {
  name: string;
  isDirectory(): boolean;
  isFile(): boolean;
}

export function readContentDir(p: string): VirtualDirent[] {
  const v = virtualPath(p);
  const children = v ? tree!.dirs.get(v) : undefined;
  if (!v || !children) throw enoent("scandir", p);
  return [...children].map((name) => {
    const isDir = tree!.dirs.has(`${v}/${name}`);
    return { name, isDirectory: () => isDir, isFile: () => !isDir };
  });
}

export function readContentFile(p: string): string {
  const v = virtualPath(p);
  const e = v ? tree!.files.get(v) : undefined;
  if (!e) throw enoent("open", p);
  return entryFileText(e);
}

export function contentPathExists(p: string): boolean {
  const v = virtualPath(p);
  return v !== null && (tree!.files.has(v) || tree!.dirs.has(v));
}
