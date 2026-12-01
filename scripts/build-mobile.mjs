// Build the offline Android app's web assets and sync them into android/.
//   npm run build:mobile            (data bundles must exist: npm run mobile:data)
// Steps: regenerate the mobile store schema + route table, `next build` with
// BUILD_TARGET=mobile (static export into out/), then `cap sync android`.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

function run(cmd, args, env = {}) {
  console.log(`\n> ${cmd} ${args.join(" ")}`);
  const r = spawnSync(cmd, args, {
    stdio: "inherit",
    shell: process.platform === "win32",
    env: { ...process.env, ...env },
  });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

for (const f of ["public/data/content.json", "public/data/cities.json"]) {
  if (!existsSync(f)) {
    console.error(`Missing ${f} — run \`npm run mobile:data\` first.`);
    process.exit(1);
  }
}

run("node", ["scripts/gen-store-schema.mts"]);
run("node", ["scripts/gen-route-table.mts"]);
run("npx", ["next", "build"], { BUILD_TARGET: "mobile" });
flattenSegmentPrefetches("out");
if (existsSync("android")) run("npx", ["cap", "sync", "android"]);
else console.log("\nNo android/ project yet — run `npx cap add android` once.");

// The export writes per-segment prefetch payloads as nested folders
// (`settings/__next.settings/__PAGE__.txt`), while the router requests the
// dotted name (`settings/__next.settings.__PAGE__.txt`). Without a server to
// rewrite them, every link prefetch 404s (harmless, navigation falls back,
// but noisy and slower). Copy each one to the name the router asks for.
function flattenSegmentPrefetches(dir) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (!statSync(full).isDirectory()) continue;
    if (name.startsWith("__next.")) {
      for (const file of walk(full)) {
        const rel = path.relative(full, file).split(path.sep).join(".");
        copyFileSync(file, path.join(dir, `${name}.${rel}`));
      }
    } else {
      flattenSegmentPrefetches(full);
    }
  }
}

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) yield* walk(full);
    else yield full;
  }
}
