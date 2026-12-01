import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { HE, HE_AREAS } from "./he";
import { makeT, translate, translateCount } from "./translate";

const ROOT = path.resolve(__dirname, "../..");

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) out.push(...sourceFiles(full));
    else if (/\.(tsx?|mts)$/.test(name) && !/\.test\.tsx?$/.test(name)) {
      out.push(full);
    }
  }
  return out;
}

/** Unescape a JS string literal body (the quote style is known). */
function literal(body: string): string {
  return body.replace(/\\(["'`\\])/g, "$1").replace(/\\n/g, "\n");
}

/** Every literal key passed to t("…") / t.n(n, "…", "…") in app code. */
function usedKeys(): { plain: Set<string>; counted: Set<string> } {
  const plain = new Set<string>();
  const counted = new Set<string>();
  const files = [
    ...sourceFiles(path.join(ROOT, "app")),
    ...sourceFiles(path.join(ROOT, "components")),
    ...sourceFiles(path.join(ROOT, "lib")),
  ];
  const STR = String.raw`("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')`;
  const plainRe = new RegExp(String.raw`\bt\(\s*` + STR, "g");
  const countRe = new RegExp(String.raw`\bt\.n\(\s*[^,]+,\s*` + STR, "g");
  for (const f of files) {
    // Comments may show example calls; only code counts.
    // Line comments go first: one that merely mentions "/*" must not
    // open a block that swallows the code after it.
    const src = readFileSync(f, "utf8")
      .replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1")
      .replace(/\/\*[\s\S]*?\*\//g, "");
    for (const m of src.matchAll(plainRe)) plain.add(literal(m[1].slice(1, -1)));
    for (const m of src.matchAll(countRe)) counted.add(literal(m[1].slice(1, -1)));
  }
  return { plain, counted };
}

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("translate", () => {
  it("falls back to English and fills placeholders", () => {
    expect(translate("en", "Hello {name}", { name: "Dana" })).toBe("Hello Dana");
    expect(translate("he", "__no such key__ {n}", { n: 3 })).toBe("__no such key__ 3");
  });

  it("picks plural forms", () => {
    expect(translateCount("en", 1, "{count} event", "{count} events")).toBe("1 event");
    expect(translateCount("en", 4, "{count} event", "{count} events")).toBe("4 events");
    expect(makeT("en").n(2, "{count} day", "{count} days")).toBe("2 days");
  });
});

describe("Hebrew dictionary", () => {
  it("has an entry for every t() key used in the app", () => {
    const { plain, counted } = usedKeys();
    const missing = [...plain].filter((k) => !(k in HE));
    for (const k of counted) {
      if (!(`${k}|other` in HE)) missing.push(`${k}|other`);
    }
    expect(missing).toEqual([]);
  });

  it("defines no key in two areas", () => {
    const seen = new Map<string, string>();
    const dupes: string[] = [];
    for (const [area, dict] of Object.entries(HE_AREAS)) {
      for (const k of Object.keys(dict)) {
        if (seen.has(k)) dupes.push(`${k} (${seen.get(k)} + ${area})`);
        else seen.set(k, area);
      }
    }
    expect(dupes).toEqual([]);
  });

  it("keeps every placeholder and is actually Hebrew", () => {
    const bad: string[] = [];
    for (const [en, he] of Object.entries(HE)) {
      const key = en.replace(/\|(one|other)$/, "");
      // A singular form may spell the number out ("רשומה אחת"): only
      // {count} may go missing, and only there.
      const expected = en.endsWith("|one")
        ? placeholders(key).filter((p) => p !== "count" || placeholders(he).includes("count"))
        : placeholders(key);
      if (expected.join() !== placeholders(he).join()) bad.push(`placeholders: ${en}`);
      // Pure symbols/numbers/names may legitimately stay as they are.
      if (/[A-Za-z]{3,}/.test(key) && !/[֐-׿]/.test(he)) bad.push(`not Hebrew: ${en}`);
    }
    expect(bad).toEqual([]);
  });
});
