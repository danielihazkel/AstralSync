import { contentPathExists, readContentDir, readContentFile } from "../contentSource";

/**
 * `node:fs` / `fs` for the offline build — just the read-only calls
 * lib/content.ts makes, served from the content bundle
 * (lib/mobile/contentSource.ts). Anything else throws, loudly.
 */

function readdirSync(p: string, opts?: { withFileTypes?: boolean }) {
  const entries = readContentDir(String(p));
  return opts?.withFileTypes ? entries : entries.map((d) => d.name);
}

function readFileSync(p: string, _encoding?: unknown): string {
  return readContentFile(String(p));
}

function existsSync(p: string): boolean {
  return contentPathExists(String(p));
}

function unsupported(name: string) {
  return () => {
    throw new Error(`fs.${name} is unavailable in the offline build`);
  };
}

const fs = {
  readdirSync,
  readFileSync,
  existsSync,
  writeFileSync: unsupported("writeFileSync"),
  statSync: unsupported("statSync"),
  promises: {},
};

export { readdirSync, readFileSync, existsSync };
export default fs;
