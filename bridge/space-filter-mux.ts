import type { MuxAdapter, MuxSnapshot } from "./mux/types.ts";

// FORK (2026-11-30, the operator's call): the workspaces this machine shows its phone.
//
// `COLLIE_SHOW_SPACES` names them by label, comma-separated, case-insensitive. Every other space —
// and every tab and pane in it — is dropped from the snapshot before the state engine sees it, so a
// hidden workspace is absent everywhere the phone looks (dashboard, switcher, search) and its panes
// never push. Unset or empty, nothing is filtered: upstream's behaviour.
//
// Why at the adapter and not on the phone: the dashboard's own workspace filter is per device and
// covers the dashboard only. This deployment's herdr `dev` session holds the agents a supervising
// agent runs (scheduler jobs, parallel `aux-*` lanes); the operator does not want them on the phone
// at all. Both instances of the crew carry the same value, so the phone sees only the named
// workspace wherever it lives.
//
// Only `snapshot()` is narrowed. A pane id the phone never saw is one it never addresses; the other
// verbs pass through so a launch that lands in a named workspace still works on the first poll.

/** The configured labels, folded for comparison; null when nothing is configured (no filter). */
export function showSpacesSet(labels: readonly string[]): ReadonlySet<string> | null {
  const folded = labels.map((label) => label.trim().toLowerCase()).filter((label) => label !== "");
  return folded.length === 0 ? null : new Set(folded);
}

/** The snapshot with only the named spaces, their tabs and their panes, in the mux's own order. */
export function filterSnapshot(snapshot: MuxSnapshot, show: ReadonlySet<string>): MuxSnapshot {
  const spaces = snapshot.spaces.filter((space) => show.has(space.label.trim().toLowerCase()));
  const kept = new Set(spaces.map((space) => space.spaceId));
  return {
    ...snapshot,
    spaces,
    tabs: snapshot.tabs.filter((tab) => kept.has(tab.spaceId)),
    panes: snapshot.panes.filter((pane) => kept.has(pane.spaceId)),
  };
}

/** `adapter` with its snapshot narrowed to `show`; the adapter itself when `show` is null. */
export function withSpaceFilter<A extends MuxAdapter>(adapter: A, show: ReadonlySet<string> | null): A {
  if (show === null) return adapter;
  // A Proxy rather than a spread: the adapter's `capabilities` is a getter re-read per request and
  // its optional verbs vary by multiplexer; forwarding every property keeps all of that exactly as
  // the wrapped adapter declares it, and only `snapshot` is replaced.
  return new Proxy(adapter, {
    get(target, prop) {
      if (prop === "snapshot") return async () => filterSnapshot(await target.snapshot(), show);
      const value: unknown = Reflect.get(target, prop, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}
