import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL(".", import.meta.url)) },
  },
  test: {
    // The route tests load the whole interpretation library from disk —
    // some 3,300 files since the Hebrew translations — and that takes
    // several seconds in a checkout where file reads are slow (antivirus,
    // a watcher on the folder). The default 5 s was failing them there.
    testTimeout: 20_000,
    include: [
      "packages/**/test/**/*.test.ts",
      "lib/**/*.test.ts",
      "components/**/*.test.ts",
      // Server-rendered with react-dom/server: plain Node, no DOM needed.
      "components/**/*.test.tsx",
    ],
  },
});
