import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, vi } from "vitest";
import { cleanup } from "@testing-library/react";

import { server } from "./msw";
import { __resetConnectionHealth } from "@/lib/connection-health";
import { __resetPairing } from "@/lib/pairing";
import { __resetConfigMemo } from "@/lib/api";
import { __resetDraftPrune } from "@/lib/drafts";
import { __resetDashPrefs } from "@/hooks/use-dash-prefs";
import { __resetHeldChat } from "@/lib/chat-held";
import { __resetPins } from "@/lib/pins";
import { __resetPinHint } from "@/lib/pin-hint";
import { __resetHiddenMachines } from "@/lib/hidden-machines";
import { __resetAuthedUrls } from "@/lib/authed-url";
import { __resetStore } from "@/lib/store";
import { __resetChatTail } from "@/lib/chat-tail";
import { resetFoldersCacheForTests } from "@/lib/folders";
import { __resetSessionCards } from "@/lib/session-cards";
import { __resetReport } from "@/lib/report/store";

// One MSW server for all tests; tests add per-case overrides with `server.use(...)`. It LIVES in
// `./msw.ts`, which touches no document, so the pure-logic project can load it without this file
// (see that file's header). Re-exported here because 300-odd tests already import it from this path
// and the split is not about them.
export { server };

// ── jsdom 29 defines Storage but never wires up the globals ──────────────────────────────────────
// `globalThis.localStorage` is a plain `{}` here — no getItem, no setItem — while `Storage` itself is
// a complete class whose methods brand-check their receiver, so `Object.create(Storage.prototype)`
// throws on first use and there is no supported way to mint a real instance. Every call site in the
// app guards its access, so nothing THREW: the tests that assert persistence simply failed, 133 of
// them across 18 files, and the tree learned to read that number as weather. Two real costs — a
// persistence regression could not be caught by any test in this repo, and a genuinely new failure
// had to be found inside a wall of expected ones.
//
// So the prototype's methods are replaced with Map-backed ones (nothing else in the process holds a
// real Storage instance, so there is nothing to break) and the two globals become plain objects on
// that prototype.
//
// THE MEMBERS GO ON `Storage.prototype`, NOT ON THE INSTANCES, and that is the whole subtlety. This
// suite simulates Safari private mode with `vi.spyOn(Storage.prototype, "setItem")`
// (lib/drafts.test.ts); an own method on the instance shadows that spy, the throw never happens, and
// a test whose entire purpose is proving the throw is survived passes without exercising it. Found
// exactly that way — the first version of this shim took 133 failures to 1, and the 1 was this.
//
// The guard asks whether the GLOBAL is usable, not whether the prototype has methods: here it has
// them and they are the reason a hand-made instance fails. A jsdom that wires the globals up gets
// left alone.
// SAFETY: the shim runs only when the global is NOT a working Storage — `"getItem" in localStorage`
// walks the prototype chain, so a real jsdom instance answers true and is left alone, while the
// plain `{}` this environment installs answers false. `"Storage" in globalThis` is what makes the
// class references below safe.
const storageIsWired = "Storage" in globalThis && "getItem" in globalThis.localStorage;

if (!storageIsWired && "Storage" in globalThis) {
  const backing = new WeakMap<Storage, Map<string, string>>();
  const mapOf = (s: Storage): Map<string, string> => {
    let m = backing.get(s);
    if (!m) {
      m = new Map<string, string>();
      backing.set(s, m);
    }
    return m;
  };
  Object.assign(Storage.prototype, {
    getItem(this: Storage, k: string): string | null {
      return mapOf(this).get(String(k)) ?? null;
    },
    setItem(this: Storage, k: string, v: string): void {
      mapOf(this).set(String(k), String(v));
    },
    removeItem(this: Storage, k: string): void {
      mapOf(this).delete(String(k));
    },
    clear(this: Storage): void {
      mapOf(this).clear();
    },
    key(this: Storage, i: number): string | null {
      return [...mapOf(this).keys()][i] ?? null;
    },
  });
  Object.defineProperty(Storage.prototype, "length", {
    configurable: true,
    get(this: Storage) {
      return mapOf(this).size;
    },
  });
  for (const name of ["localStorage", "sessionStorage"] as const) {
    // SAFETY: every member the app and this suite touch has just been redefined above as an ordinary
    // Map-backed function, so the object needs nothing from Storage but its prototype — which is
    // exactly what `Object.create` gives it, and what makes the spies find their target.
    const instance = Object.create(Storage.prototype) as Storage;
    // A real Storage lists its stored keys as its own enumerable properties, so
    // `Object.keys(localStorage)` names every entry — upstream's own tests find a key that way
    // (lib/mirror-invert.test.ts, 1.12.0). A bare `Object.create` has no own properties, so it answered
    // `[]` and four of them failed here while passing upstream. The Proxy adds exactly that listing and
    // nothing else: every method still resolves through the prototype, so the Storage.prototype spies
    // above keep their target, and `this` inside them is the proxy, which is the key the backing map
    // was filed under from the first call.
    const value: Storage = new Proxy(instance, {
      ownKeys: (target): (string | symbol)[] => [...Reflect.ownKeys(target), ...mapOf(value).keys()],
      getOwnPropertyDescriptor: (target, prop): PropertyDescriptor | undefined =>
        typeof prop === "string" && mapOf(value).has(prop)
          ? { value: mapOf(value).get(prop), enumerable: true, configurable: true, writable: true }
          : Reflect.getOwnPropertyDescriptor(target, prop),
    });
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
    if ("window" in globalThis) {
      Object.defineProperty(window, name, { value, configurable: true, writable: true });
    }
  }
}

// The connection-health store is module-scoped and initialises its anchor to module-load time. Pin it
// to "now" before every test so a component rendered minutes after the file loaded never reads a stale
// anchor as an escalated outage. Fake-timer escalation suites re-pin AFTER vi.useFakeTimers() so the
// anchor equals the frozen clock exactly.
beforeEach(() => __resetConnectionHealth());
// The pairing refusal latch is module-scoped too: one test's 403 "device not paired" would otherwise
// leave every later test's composer read-only. (The token itself rides localStorage, cleared below.)
beforeEach(() => __resetPairing());
// FORK: `/api/config` is memoised for a few seconds so a cold boot fetches it once instead of three
// times (lib/api.ts). The memo is module-scoped, and a suite runs far inside its window — one test's
// handler would otherwise answer the next test, which mocked a different bridge.
beforeEach(() => __resetConfigMemo());
// Persisted state (composer drafts, prefs) must not leak between cases — a draft saved by one test
// would be restored into the next test's freshly-mounted composer.
// `localStorage.clear()` alone stopped being enough when the draft store grew a second, in-memory
// tier (lib/drafts.ts) for drafts too large to persist: that one lives in module scope, which a
// storage clear cannot reach and which outlives every unmount by design.
beforeEach(() => {
  try {
    localStorage.clear();
  } catch {
    // ignore
  }
  __resetDraftPrune();
  // FORK: the dash prefs are one module store (hooks/use-dash-prefs.ts), read from storage once. Reload
  // it from the storage just cleared, or one case's belt size or Changes depth answers the next case.
  __resetDashPrefs();
  // The pins store keeps its list in module scope (lib/pins.ts), which the storage clear above
  // cannot reach: one case's pin would otherwise lead the next case's dashboard.
  __resetPins();
  // And the pin hint's flag beside it (lib/pin-hint.ts): one case's pin or dismissal would otherwise
  // hide the next case's hint.
  __resetPinHint();
  // The hidden-machines store too (lib/hidden-machines.ts): one case's hidden peer would otherwise
  // leave the next case's crew dashboard short a machine.
  __resetHiddenMachines();
  // The on-device store falls back to a memory map in jsdom (no IndexedDB), and that map lives in
  // module scope: one case's saved snapshot or Chat tail would otherwise draw in the next case's cold
  // open (lib/store.ts, ADR 0087). The Chat tail's password holds sit beside it (lib/chat-tail.ts).
  __resetStore();
  __resetChatTail();
  // The last live window of each pane, in memory (lib/chat-held.ts): one case's thread would open the next one's pane.
  __resetHeldChat();
});
// `server.resetHandlers()` and the typed-draft reset went with the server to `./msw.ts`, so both
// projects get them. This one keeps the half that needs a document.
afterEach(() => cleanup());

// jsdom has no object URLs, and a journal picture, the multiplexer's mark and an operator font are
// now loaded with the pairing token and drawn from one (lib/authed-url.ts, ADR 0086). A stub that
// names the bytes is enough to render, and it is installed unconditionally so every run sees the
// same `blob:` shape; a test that asserts revocation defines its own.
let nextObjectUrl = 0;
Object.defineProperty(URL, "createObjectURL", {
  configurable: true,
  writable: true,
  value: () => `blob:collie-test/${String(++nextObjectUrl)}`,
});
Object.defineProperty(URL, "revokeObjectURL", { configurable: true, writable: true, value: () => undefined });
beforeEach(() => __resetAuthedUrls());
// The New page's folder cache is module-scoped: one test's list must not open the next test's page.
beforeEach(() => resetFoldersCacheForTests());
// The session cards are module-scoped (lib/session-cards.ts): one case's program session would
// otherwise answer the next case's capability reads.
beforeEach(() => __resetSessionCards());

// jsdom gaps that the terminal mirror / sheets touch.
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = vi.fn();
}
if (!("matchMedia" in window)) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  });
}
// The report streaks and the open sheet are module-scoped (lib/report/store.ts, ADR 0123): one case's
// failed sends would otherwise count toward the next case's card.
beforeEach(() => __resetReport());
