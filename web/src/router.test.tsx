import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { waitFor } from "@testing-library/react";

import { isLazyScreen } from "@/lib/lazy-route";
import { router } from "./router";

// FORK: the dashboard, a space, a pane and the overview are on the shell; the fork's artifact pages
// load on demand. Since 1.30 every on-demand screen goes through the router's `lazy` (lazyScreen,
// ADR 0169), so the split routes carry a `lazy` from `lazyScreen` and the eager ones a plain element.
describe("router — route-level code splitting", () => {
  const children = router.routes[0]!.children!;
  const routeOf = (path: string | undefined) =>
    children.find((r) => (path === undefined ? r.index === true : r.path === path))!;

  it.each(["artifacts", "artifacts/:id"])("%s loads on demand", (path) => {
    expect(isLazyScreen(routeOf(path).lazy)).toBe(true);
  });

  it.each([undefined, "space/:spaceId", "pane/:paneId", "overview"])("%s is on the shell", (path) => {
    const route = routeOf(path);
    expect(route.lazy).toBeUndefined();
    expect(route.element).toBeDefined();
  });

  // FORK: the redirect an iOS Shortcut can name. A loader, no element.
  it("pane/last is a loader-only redirect", () => {
    const route = children.find((r) => r.path === "pane/last")!;
    expect(route.loader).toBeTypeOf("function");
    expect(route.element).toBeUndefined();
  });
});

// The QR `collie pair` prints names `/settings?pair=<code>`. Settings became an index of four
// sections and the pairing form moved to System, so the index forwards (src/router.tsx, with the
// target from `pairLandingPath` in lib/nav.ts, which nav.test.ts pins). The forward is a router
// fact: the loader returns `replace(...)`, so Back does not land on the index and bounce forward
// again. The router is created at module scope from the document's own location, so each case
// sets the URL first and imports a fresh copy.
async function bootAt(path: string) {
  vi.resetModules();
  window.history.replaceState(null, "", "/");
  window.history.pushState(null, "", path);
  const { router } = await import("./router");
  await waitFor(() => expect(router.state.initialized).toBe(true));
  return router;
}

describe("router: the pairing forward", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
  });
  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it("lands a scanned pairing link on Devices and machines with the whole query intact", async () => {
    const router = await bootAt("/settings?h=badger&pair=ABCD2345");
    await waitFor(() => expect(router.state.location.pathname).toBe("/settings/devices"));
    expect(router.state.location.search).toBe("?h=badger&pair=ABCD2345");
    expect(window.location.pathname).toBe("/settings/devices");
  });

  it("replaces the entry, so there is no extra history step to bounce back through", async () => {
    const before = window.history.length;
    const router = await bootAt("/settings?pair=ABCD2345");
    await waitFor(() => expect(router.state.location.pathname).toBe("/settings/devices"));
    // bootAt pushed exactly one entry (the scanned URL); the forward replaced it instead of adding one.
    expect(window.history.length).toBe(before + 1);
  });

  it("leaves Settings without a code as the index", async () => {
    const router = await bootAt("/settings");
    expect(router.state.location.pathname).toBe("/settings");
    expect(window.location.pathname).toBe("/settings");
  });
});

// ADR 0179: the one alias. An old `/hill...` bookmark or notification replaces itself with `/asks`, the query kept.
describe("router: the old /hill address", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
  });
  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it.each([
    ["/hill", "/asks", ""],
    ["/hill?h=badger", "/asks", "?h=badger"],
    ["/hill/ask/ak_aaaaaaaaaaaa", "/asks", ""],
    ["/hill/ask/dc_aaaaaaaaaaaa/context?h=badger", "/asks", "?h=badger"],
  ])("sends %s to the board", async (from, pathname, search) => {
    const router = await bootAt(from);
    await waitFor(() => expect(router.state.location.pathname).toBe(pathname));
    expect(router.state.location.search).toBe(search);
    expect(window.location.pathname).toBe(pathname);
  });

  it("replaces the entry, so Back does not bounce", async () => {
    const before = window.history.length;
    const router = await bootAt("/hill");
    await waitFor(() => expect(router.state.location.pathname).toBe("/asks"));
    expect(window.history.length).toBe(before + 1);
  });
});
