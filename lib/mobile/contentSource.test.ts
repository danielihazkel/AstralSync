import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { parseEntryFile } from "@/lib/content";
import {
  contentIndexFromBundle,
  setContentBundle,
  type ContentBundle,
  type ContentBundleEntry,
} from "./contentSource";

// The offline content path: the bundle scripts/build-mobile-data.mts writes,
// served to the UNCHANGED lib/content.ts through the fs/path shims.

function bundleFromDisk(): ContentBundle {
  const root = path.join(process.cwd(), "content");
  const walk = (dir: string, rel = ""): string[] =>
    readdirSync(path.join(dir, rel), { withFileTypes: true }).flatMap((d) => {
      const r = rel === "" ? d.name : `${rel}/${d.name}`;
      return d.isDirectory() ? walk(dir, r) : d.name.endsWith(".md") ? [r] : [];
    });
  const locales: Record<string, ContentBundleEntry[]> = {};
  for (const locale of ["en", "he"]) {
    const base = path.join(root, locale);
    locales[locale] = walk(base).map((rel) => {
      const e = parseEntryFile(readFileSync(path.join(base, rel), "utf8"), rel);
      return { path: rel, key: e.key, title: e.title, essence: e.essence, bodyMd: e.bodyMd };
    });
  }
  return { format: 1, version: "test", locales };
}

describe("content bundle", () => {
  const bundle = bundleFromDisk();

  // Parses the whole library twice: generous timeout for a loaded full run.
  it("feeds lib/content.ts through the fs/path shims, entry for entry", { timeout: 60_000 }, async () => {
    const real = await import("@/lib/content");
    const expected = {
      en: real.loadContentIndex(real.contentRoot("en")),
      he: real.loadContentIndex(real.contentRoot("he")),
    };

    vi.resetModules();
    // The shim reads the (fresh) module instance's bundle.
    (await import("./contentSource")).setContentBundle(bundle);
    vi.doMock("node:fs", () => import("./shims/fs"));
    vi.doMock("node:path", () => import("./shims/path"));
    const shimmed = await import("@/lib/content");
    for (const locale of ["en", "he"] as const) {
      const index = shimmed.loadContentIndex(shimmed.contentRoot(locale));
      expect(index.entries.size).toBe(expected[locale].entries.size);
      expect([...index.entries]).toEqual([...expected[locale].entries]);
    }
    vi.doUnmock("node:fs");
    vi.doUnmock("node:path");
  });

  it("builds a ContentIndex directly", () => {
    setContentBundle(bundle);
    const index = contentIndexFromBundle("en");
    expect(index.version).toBe("test");
    expect(index.entries.size).toBe(bundle.locales.en.length);
    const sample = bundle.locales.en[0];
    expect(index.entries.get(sample.key)?.bodyMd).toBe(sample.bodyMd);
  });

  it("fails loudly before the bundle is loaded", () => {
    setContentBundle(null);
    expect(() => contentIndexFromBundle("en")).toThrow(/not loaded/);
  });
});
