/**
 * The version of this build — package.json's version and the number of
 * commits it was built from, set by next.config.ts ("0.1.0 (412)").
 * "dev" where the config did not run (unit tests).
 */
export const APP_VERSION: string = process.env.NEXT_PUBLIC_APP_VERSION ?? "dev";
