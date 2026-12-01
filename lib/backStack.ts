/**
 * What the Android Back button does. A website has the browser's Back; an
 * app is expected to close whatever is on top first — the search sheet, a
 * zoomed chart — then walk back through the pages, and only leave from the
 * first screen. Overlays register a dismiss handler while they are open
 * (`pushBackDismiss`, or the `useBackDismiss` hook); `resolveBack` is the
 * whole policy, pure so it tests in node.
 *
 * Client-safe: no DOM, no Capacitor. components/mobile/NativeChrome.tsx
 * wires it to the hardware button.
 */

interface Entry {
  id: number;
  dismiss: () => void;
}

const stack: Entry[] = [];
let nextId = 1;

/** Register an open overlay. Returns its unregister function. */
export function pushBackDismiss(dismiss: () => void): () => void {
  const id = nextId++;
  stack.push({ id, dismiss });
  return () => {
    const i = stack.findIndex((e) => e.id === id);
    if (i !== -1) stack.splice(i, 1);
  };
}

export function hasBackDismiss(): boolean {
  return stack.length > 0;
}

/** Close the most recently opened overlay. False when none is open. */
export function dismissTop(): boolean {
  const top = stack.pop();
  if (!top) return false;
  top.dismiss();
  return true;
}

/** Test hook. */
export function resetBackStack(): void {
  stack.length = 0;
}

export type BackAction = "dismiss" | "history" | "home" | "minimise";

/** `/profile/` and `/profile` are the same page (the export uses the
 *  trailing-slash spelling). */
export function normalizePath(path: string): string {
  const bare = path.split(/[?#]/)[0];
  return bare.length > 1 && bare.endsWith("/") ? bare.slice(0, -1) : bare;
}

/**
 * One Back press → one action:
 *  1. an open overlay closes;
 *  2. otherwise the previous page, when there is one;
 *  3. otherwise the first screen (a deep link or shortcut can open the app
 *     on an inner page with no history behind it);
 *  4. on the first screen, the app goes to the background — never exits, so
 *     coming back is instant.
 */
export function resolveBack(ctx: {
  hasOverlay: boolean;
  canGoBack: boolean;
  path: string;
}): BackAction {
  if (ctx.hasOverlay) return "dismiss";
  if (ctx.canGoBack) return "history";
  if (normalizePath(ctx.path) !== "/") return "home";
  return "minimise";
}
