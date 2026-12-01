# lib/mobile — the on-device data layer (offline Android build)

One codebase, two targets. The web/PC build is unchanged: a Next server over
MySQL. The offline build (Capacitor wrapping a Next `output: "export"` static
build) swaps a handful of modules through bundler aliases so the very same
`lib/` services and `app/api` route handlers run inside the page:

| Module the app imports | Offline replacement | What it is |
| --- | --- | --- |
| `@/lib/db` (and `./db` inside `lib/`) | `lib/mobile/db.ts` | Same `prisma` export, backed by the in-memory store, persisted to IndexedDB, wrapped with the same write-once + soft-delete guard (`guardQueryArgs` in `lib/softDelete.ts`) |
| `@prisma/client` (runtime values) | `lib/mobile/prismaShim.ts` | `Prisma.PrismaClientKnownRequestError`, `Prisma.DbNull` / `JsonNull`, enum objects. Prisma *types* still come from the real package at type-check time |
| `@/lib/tz` (and `./tz` inside `lib/`) | `lib/mobile/tz.ts` | `timezoneFor` without geo-tz: precomputed zones for bundle cities, `@photostructure/tz-lookup` for any other point; re-exports `isValidTimeZone` and `wallTime` |
| `node:fs` / `fs`, `node:path` / `path` (content source) | `lib/mobile/shims/fs.ts`, `lib/mobile/shims/path.ts` | A read-only virtual `content/<locale>/…` tree served from `public/data/content.json`, so the unchanged `lib/content.ts` parser, key check and cache still run |
| `next/server` | `lib/mobile/nextServerShim.ts` | `NextRequest` (a `Request` with `nextUrl`, `cookies`), `NextResponse.json/redirect/next`, `after`, `connection` |

Two runtime calls at app start (before the first render that reads data):

```ts
import { loadContentBundle } from "@/lib/mobile/contentSource";
import { installFetchShim } from "@/lib/mobile/fetchShim";

await loadContentBundle();   // lib/content.ts's loadContentIndex() is synchronous
await installFetchShim();    // fetch('/api/…') → app/api route handlers, in-page
```

This is wired: with `BUILD_TARGET=mobile`, `next.config.ts` aliases the
modules below through `turbopack.resolveAlias`,
`components/mobile/MobileRuntime.tsx` runs the two calls above before the
first render (`lib/mobile/runtimeEntry.mobile.ts`), and
`scripts/build-mobile.mjs` produces the static export the Capacitor project
in `android/` wraps. Building and installing: `ANDROID.md`.

**Alias caveat.** `turbopack.resolveAlias` matches import *requests*. Thirteen
`lib/` files import the database as `./db`, three import `./tz`, and six import
`./content` (fine — content is shimmed below it via `fs`/`path`). The wiring
step must either alias those requests too or normalise them to `@/lib/db` /
`@/lib/tz` (a mechanical one-line change per file). `node:fs` is aliased
globally; nothing else in the client bundle may rely on it.

## Pieces

- **`store/`** — an in-memory implementation of the Prisma query subset the
  app uses, generated from the schema rather than hand-written per model:
  - `schema.generated.ts` ← `node scripts/gen-store-schema.mts` from
    `Prisma.dmmf` (models, field types, `@id`/autoincrement, `@default`,
    `@updatedAt`, `@@unique` incl. compound keys named like Prisma's
    `profileId_version`, relations with FK fields and `onDelete`). Also writes
    `../prismaEnums.generated.ts`. Rerun after every `prisma generate`;
    `generated.test.ts` fails while either file is stale.
  - `store.ts` — synchronous evaluation: `findUnique` (compound keys) /
    `findFirst` / `findMany` / `count` / `create` / `createMany`
    (`skipDuplicates`) / `update` / `updateMany` / `upsert` / `delete` /
    `deleteMany`, the `*OrThrow` reads; where = equality, `in`/`notIn`,
    `lt`/`lte`/`gt`/`gte`, `not` (value, `null`, nested), `contains` /
    `startsWith` / `endsWith` with MySQL LIKE semantics (wildcards unless
    backslash-escaped, case- and accent-insensitive like
    `utf8mb4_unicode_ci`), `AND`/`OR`/`NOT` with SQL three-valued logic,
    to-one relation filters at any depth (`is`/`isNot`), list relation
    `some`/`every`/`none`; nested `include`/`select` with
    `where`/`orderBy`/`take`/`skip`/`cursor`, `_count`; `orderBy` single or
    array with MySQL null placement (`{ sort, nulls }` too); `cursor` + `skip`
    + `take` (negative `take` too). Errors use Prisma's codes and classes:
    P2002 unique, P2003 foreign key, P2025 not found, validation errors for
    unknown fields/bad enums. Cascade / SetNull / Restrict on delete,
    autoincrement, `now()` and literal defaults, `@updatedAt`, Json columns
    (`DbNull`/`JsonNull` → `null`, values deep-copied in and out).
    Tables are immutable arrays, so every statement is atomic and rollback is
    restoring array references.
  - `client.ts` — the Prisma-shaped surface: model delegates returning lazy
    PrismaPromise-like thenables, interactive `$transaction(fn)` (snapshot
    rollback on throw) and array `$transaction([...])`, `$queryRaw` /
    `$executeRaw` as no-ops (the only raw query is a MySQL `FOR UPDATE` row
    lock). Transactions run one at a time; an outside write waits for the
    open one. A `middleware` option plays the role of the Prisma
    `$allOperations` query extension; `lazyTables` load read-only data on
    first reach.
  - `persistence.ts` — whole-store JSON document (DateTime columns tagged
    `{"$date": ms}`), debounced after each committed write, flushed on
    `visibilitychange`/`pagehide`, `navigator.storage.persist()` requested.
    Loading tolerates schema drift: unknown models/columns are dropped,
    missing columns get their default. Adapters: `indexedDbAdapter()`
    (device) and `memoryAdapter()` (tests).
- **`db.ts`** — `createMobileDb()` assembles store + guard + persistence;
  the GeoCity table is filled lazily from `public/data/cities.json` and
  never persisted, except rows the app adds itself (an import's unknown
  birth city).
- **`cities.ts`, `tz.ts`, `contentSource.ts`, `shims/`** — the bundles' loaders.
- **`fetchShim.ts`, `routeMatch.ts`, `routeTable.generated.ts`** — the
  in-page API. The table is `node scripts/gen-route-table.mts` over
  `app/api/**/route.ts` (lazy imports); static segments win over `[id]`,
  params are decoded, missing methods answer 405 (`HEAD` falls back to
  `GET`), thrown handlers 500, streaming bodies pass straight through, and
  every non-`/api/` or cross-origin URL goes to the real `fetch`.
- **`testing.ts`** — `createTestDb()` for tests: the real mobile client over
  an in-memory adapter and a seven-city bundle.

## Data bundles

```
node scripts/build-mobile-data.mts                       # downloads cities15000.zip
node scripts/build-mobile-data.mts --cities-zip <file>   # local .zip or .txt
node --env-file=.env scripts/build-mobile-data.mts --cities-from-db
```

writes `public/data/content.json` (~1.7 MB, en + he, parsed and key-checked
with `lib/content.ts`'s parser) and `public/data/cities.json` (~30k rows, IANA
zone precomputed with geo-tz). Both are gitignored build artifacts.

## Tests

`lib/mobile/**/*.test.ts` run in plain Node: the engine (`store/store.test.ts`),
persistence, drift guards, the fetch dispatcher, the content shims, and
`contract.test.ts`, which runs the real `lib/` services and `app/api` routes
against the store via `vi.mock("@/lib/db")`: profile + snapshot versioning,
the write-once guard, soft delete → Trash → restore → purge cascades, journal
cursor paging, the life-event cap transaction, a full export → import round
trip, P2002 → 409, and city search.
