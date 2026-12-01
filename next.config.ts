import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // `typescript` resolves to the TS 6 line (typescript-eslint needs its JS
  // API — see the aliases in package.json), and that package ships no `tsc`
  // bin for the CLI mode Next defaults to. Type-check via the TS 6 API;
  // `npm run typecheck` covers the fast native TS 7 compiler path.
  experimental: {
    useTypeScriptCli: false,
  },
  transpilePackages: [
    "@astralsync/astro-core",
    "@astralsync/numero-core",
    "@astralsync/hebrew-core",
  ],
  // geo-tz reads its timezone boundary data from node_modules at runtime and
  // must not be bundled.
  serverExternalPackages: ["geo-tz", "@prisma/client"],
  // lib/content.ts reads content/ from process.cwd() at runtime; without this,
  // standalone/containerized builds ship with an empty content library.
  outputFileTracingIncludes: {
    "/*": ["content/**/*"],
    // app/sw.js/route.ts reads the worker source from disk at runtime.
    "/sw.js": ["lib/pwa/sw.src.js"],
  },
  // Pages address records by query string (lib/routes.ts) so the Android
  // static export can contain them; old bookmarks keep working here.
  async redirects() {
    return [
      { source: "/profiles/:id(\\d+)", destination: "/profile?id=:id", permanent: false },
      {
        source: "/profiles/:id(\\d+)/:page(edit|birth-time|relocation|print)",
        destination: "/profile/:page?id=:id",
        permanent: false,
      },
      {
        source: "/profiles/:id(\\d+)/print/cycles",
        destination: "/profile/print/cycles?id=:id",
        permanent: false,
      },
      { source: "/calendar/:date(\\d{4}-\\d{2}-\\d{2})", destination: "/calendar/day?date=:date", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        // Per the Next PWA guide: never let browsers cache the worker script
        // itself, and pin a strict CSP for it.
        source: "/sw.js",
        headers: [
          {
            key: "Content-Type",
            value: "application/javascript; charset=utf-8",
          },
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          {
            key: "Content-Security-Policy",
            value: "default-src 'self'; script-src 'self'",
          },
        ],
      },
    ];
  },
};

/**
 * The offline Android build (BUILD_TARGET=mobile, `npm run build:mobile`):
 * a static export that Capacitor wraps. There is no server, so
 *  - only `.tsx` files are routes: every `route.ts` (the API, the manifest,
 *    the service-worker route) drops out of the export, and the same API
 *    handlers instead run in the page through lib/mobile/fetchShim.ts;
 *  - the database, Prisma runtime values, geo-tz and the content library's
 *    fs reads are swapped for their on-device versions (lib/mobile/README.md).
 */
const mobileConfig: NextConfig = {
  experimental: nextConfig.experimental,
  transpilePackages: nextConfig.transpilePackages,
  output: "export",
  pageExtensions: ["tsx"],
  images: { unoptimized: true },
  // Capacitor serves out/<route>/index.html for /<route>/.
  trailingSlash: true,
  env: { NEXT_PUBLIC_BUILD_TARGET: "mobile" },
  turbopack: {
    resolveAlias: {
      "@/lib/mobile/runtimeEntry": "./lib/mobile/runtimeEntry.mobile.ts",
      "@/lib/db": "./lib/mobile/db.ts",
      "@/lib/tz": "./lib/mobile/tz.ts",
      "@prisma/client": "./lib/mobile/prismaShim.ts",
      "next/server": "./lib/mobile/nextServerShim.ts",
      fs: "./lib/mobile/shims/fs.ts",
      "node:fs": "./lib/mobile/shims/fs.ts",
      path: "./lib/mobile/shims/path.ts",
      "node:path": "./lib/mobile/shims/path.ts",
    },
  },
};

export default process.env.BUILD_TARGET === "mobile" ? mobileConfig : nextConfig;
