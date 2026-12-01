import { AstralNative, isNativeApp } from "./astralNative";

/**
 * A small key-value store for secrets — today, the AI provider key. On
 * Android the values are encrypted with a key that never leaves the
 * phone's Keystore and are excluded from the phone's cloud backup and
 * device transfer (android/app/src/main/res/xml/data_extraction_rules.xml),
 * so a key typed into Settings stays on this device.
 */
export interface SecretStore {
  get(name: string): Promise<string | null>;
  set(name: string, value: string): Promise<void>;
  remove(name: string): Promise<void>;
}

/** The platform's secret store, or null where there is none (a browser,
 *  tests): the caller then keeps secrets with the rest of the app data. */
export function nativeSecretStore(): SecretStore | null {
  if (!isNativeApp()) return null;
  return {
    async get(name) {
      const { value } = await AstralNative.secretGet({ name });
      return value ?? null;
    },
    async set(name, value) {
      await AstralNative.secretSet({ name, value });
    },
    async remove(name) {
      await AstralNative.secretRemove({ name });
    },
  };
}

/** In-memory SecretStore for tests. */
export function memorySecretStore(
  initial: Record<string, string> = {},
): SecretStore & { values: Map<string, string>; failWrites: boolean } {
  const s = {
    values: new Map(Object.entries(initial)),
    failWrites: false,
    async get(name: string) {
      return s.values.get(name) ?? null;
    },
    async set(name: string, value: string) {
      if (s.failWrites) throw new Error("secret store is read-only");
      s.values.set(name, value);
    },
    async remove(name: string) {
      if (s.failWrites) throw new Error("secret store is read-only");
      s.values.delete(name);
    },
  };
  return s;
}
