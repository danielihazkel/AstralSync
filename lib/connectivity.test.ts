import { afterEach, describe, expect, it, vi } from "vitest";
import { apiError, canReachAi, canReachApi, isDeviceBuild } from "./connectivity";
import { makeT } from "./i18n/translate";

function setOnline(online: boolean) {
  vi.stubGlobal("navigator", { onLine: online });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("connectivity", () => {
  it("treats the web build's API as a server that needs the network", () => {
    setOnline(false);
    expect(isDeviceBuild()).toBe(false);
    expect(canReachApi()).toBe(false);
    expect(canReachAi()).toBe(false);
    setOnline(true);
    expect(canReachApi()).toBe(true);
    expect(canReachAi()).toBe(true);
  });

  it("keeps the on-device API reachable in airplane mode, but not the AI", () => {
    vi.stubEnv("NEXT_PUBLIC_BUILD_TARGET", "mobile");
    setOnline(false);
    expect(isDeviceBuild()).toBe(true);
    expect(canReachApi()).toBe(true);
    expect(canReachAi()).toBe(false);
  });

  it("assumes a connection where the browser cannot say", () => {
    vi.stubGlobal("navigator", {});
    expect(canReachApi()).toBe(true);
    expect(canReachAi()).toBe(true);
  });
});

describe("apiError", () => {
  const kinds = [
    "save",
    "update",
    "delete",
    "discard",
    "remove",
    "import",
    "export",
    "request",
    "reach",
  ] as const;

  it("mentions the server only where there is one", () => {
    for (const kind of kinds) {
      expect(apiError(makeT("en"), kind)).toMatch(/server/);
    }
    vi.stubEnv("NEXT_PUBLIC_BUILD_TARGET", "mobile");
    for (const kind of kinds) {
      expect(apiError(makeT("en"), kind)).not.toMatch(/server/);
      expect(apiError(makeT("he"), kind)).not.toMatch(/שרת/);
      expect(apiError(makeT("he"), kind)).toMatch(/[֐-׿]/);
    }
  });
});
