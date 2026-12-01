/**
 * Offline build: write the static data bundles the on-device build loads
 * instead of reading disk / MySQL at runtime (see lib/mobile/README.md):
 *
 *   public/data/content.json — the en + he interpretation library, parsed and
 *     key-checked with lib/content.ts's own parser (lib/mobile/contentSource.ts)
 *   public/data/cities.json  — GeoNames cities15000 rows with their IANA zone
 *     precomputed by geo-tz (lib/mobile/cities.ts, lib/mobile/tz.ts)
 *
 * Usage:
 *   node scripts/build-mobile-data.mts                     download cities15000.zip
 *   node scripts/build-mobile-data.mts --cities-zip <file> a local cities15000.zip / .txt
 *   node --env-file=.env scripts/build-mobile-data.mts --cities-from-db
 *                                                          the imported geo_city table
 *   --skip-cities / --skip-content                          build only one of them
 *
 * Both outputs are generated artifacts (gitignored).
 */
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";

type ContentModule = typeof import("../lib/content");
type VersionsModule = typeof import("../lib/versions");

const root = fileURLToPath(new URL("..", import.meta.url));
const outDir = path.join(root, "public", "data");
const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const option = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

const DUMP_URL = "https://download.geonames.org/export/dump/cities15000.zip";

/** Load a project TS module (and its workspace-package imports) via Vite. */
async function importTs<T>(rel: string): Promise<T> {
  const { module } = await runnerImport<T>(path.join(root, rel), {
    configFile: false,
    root,
    logLevel: "error",
    resolve: { alias: { "@": root } },
    ssr: { noExternal: [/^@astralsync\//] },
  });
  return module;
}

function writeJson(name: string, data: unknown): void {
  mkdirSync(outDir, { recursive: true });
  const file = path.join(outDir, name);
  writeFileSync(file, JSON.stringify(data));
  const kb = Math.round(statSync(file).size / 1024);
  console.log(`Wrote ${path.relative(root, file)} (${kb} kB)`);
}

// --- content ---------------------------------------------------------------

async function buildContent(): Promise<void> {
  const content = await importTs<ContentModule>("lib/content.ts");
  const { CONTENT_VERSION } = await importTs<VersionsModule>("lib/versions.ts");
  const contentDir = path.join(root, "content");

  const walk = (dir: string, rel = ""): string[] =>
    readdirSync(path.join(dir, rel), { withFileTypes: true }).flatMap((d) => {
      const r = rel === "" ? d.name : `${rel}/${d.name}`;
      if (d.isDirectory()) return walk(dir, r);
      return d.name.endsWith(".md") ? [r] : [];
    });

  const locales: Record<string, unknown[]> = {};
  for (const d of readdirSync(contentDir, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    const localeRoot = path.join(contentDir, d.name);
    const entries = walk(localeRoot)
      .sort()
      .map((rel) => {
        const e = content.parseEntryFile(readFileSync(path.join(localeRoot, rel), "utf8"), rel);
        const expected = content.keyFromPath(rel);
        if (e.key !== expected) {
          throw new Error(`content/${d.name}/${rel} declares key "${e.key}" but its path implies "${expected}"`);
        }
        return { path: rel, key: e.key, title: e.title, essence: e.essence, bodyMd: e.bodyMd };
      });
    locales[d.name] = entries;
    console.log(`content/${d.name}: ${entries.length} entries`);
  }
  writeJson("content.json", { format: 1, version: CONTENT_VERSION, locales });
}

// --- cities ----------------------------------------------------------------

interface CityRow {
  geonameId: number;
  name: string;
  asciiName: string;
  countryCode: string;
  admin1: string | null;
  lat: number;
  lng: number;
  population: number;
}

/** Same column mapping as scripts/import-geonames.mts, so coordinates match
 *  the server's geo_city rows exactly. */
function parseGeonamesTsv(txt: string): CityRow[] {
  return txt
    .split("\n")
    .filter((line) => line.trim().length > 0)
    .map((line) => {
      const c = line.split("\t");
      return {
        geonameId: Number(c[0]),
        name: c[1],
        asciiName: c[2],
        lat: Number(c[4]),
        lng: Number(c[5]),
        countryCode: c[8],
        admin1: c[10] || null,
        population: Number(c[14]) || 0,
      };
    })
    .filter((r) => Number.isFinite(r.geonameId) && r.name);
}

async function readZip(buf: Buffer): Promise<string> {
  const { default: AdmZip } = await import("adm-zip");
  const txt = new AdmZip(buf).readAsText("cities15000.txt");
  if (!txt) throw new Error("cities15000.txt not found in archive");
  return txt;
}

async function loadCities(): Promise<{ rows: CityRow[]; source: string }> {
  if (flag("--cities-from-db")) {
    const { PrismaClient } = await import("@prisma/client");
    const prisma = new PrismaClient();
    try {
      const rows = await prisma.geoCity.findMany({ orderBy: { geonameId: "asc" } });
      return { rows, source: "mysql:geo_city" };
    } finally {
      await prisma.$disconnect();
    }
  }
  const local = option("--cities-zip");
  if (local) {
    const buf = readFileSync(local);
    const txt = local.endsWith(".txt") ? buf.toString("utf8") : await readZip(buf);
    return { rows: parseGeonamesTsv(txt), source: "geonames:cities15000" };
  }
  console.log(`Downloading ${DUMP_URL} ...`);
  const res = await fetch(DUMP_URL);
  if (!res.ok) throw new Error(`Download failed: HTTP ${res.status}`);
  const txt = await readZip(Buffer.from(await res.arrayBuffer()));
  return { rows: parseGeonamesTsv(txt), source: "geonames:cities15000" };
}

async function buildCities(): Promise<void> {
  const { find } = await import("geo-tz");
  const { rows, source } = await loadCities();
  let dropped = 0;
  const tuples = rows
    .sort((a, b) => a.geonameId - b.geonameId)
    .flatMap((r) => {
      const tz = find(r.lat, r.lng)[0];
      if (!tz) {
        dropped++;
        return [];
      }
      return [[r.geonameId, r.name, r.asciiName, r.countryCode, r.admin1, r.lat, r.lng, r.population, tz]];
    });
  console.log(`cities: ${tuples.length} rows (${dropped} without a timezone dropped) from ${source}`);
  writeJson("cities.json", {
    format: 1,
    source,
    columns: ["geonameId", "name", "asciiName", "countryCode", "admin1", "lat", "lng", "population", "tz"],
    rows: tuples,
  });
}

if (!flag("--skip-content")) await buildContent();
if (!flag("--skip-cities")) await buildCities();
