import { describe, expect, test } from "bun:test";

import { declareCapabilities } from "./mux/capabilities.ts";
import { muxAck, muxOk, type MuxAdapter, type MuxPane, type MuxSnapshot, type MuxSpace, type MuxTab } from "./mux/types.ts";
import { loadConfig } from "./config.ts";
import { filterSnapshot, showSpacesSet, withSpaceFilter } from "./space-filter-mux.ts";

function space(spaceId: string, label: string): MuxSpace {
  return { spaceId, number: 1, label, focused: false, activeTabId: `${spaceId}-t`, tabCount: 1, paneCount: 1 };
}
function tab(spaceId: string): MuxTab {
  return { tabId: `${spaceId}-t`, spaceId, label: "main", number: 1, focused: false, paneCount: 1 };
}
function pane(spaceId: string): MuxPane {
  return { paneId: `${spaceId}-p`, spaceId, spaceLabel: spaceId, spaceNumber: 1, tabId: `${spaceId}-t`, cwd: "/tmp", focused: false, alive: true, agent: "claude", status: "idle" };
}

// The live shape on 2026-11-30: Herdr.app holds Agentry and Alfred; herdr `dev` holds aux lanes.
const SNAP: MuxSnapshot = {
  spaces: [space("a", "Agentry"), space("b", "Alfred"), space("c", "aux-p2-bt-fixes")],
  tabs: [tab("a"), tab("b"), tab("c")],
  panes: [pane("a"), pane("b"), pane("c")],
};

class FakeAdapter implements MuxAdapter {
  readonly mux = "fake";
  capabilities = declareCapabilities({ supports: ["paneGrid", "typeText"], topologyLatency: { kind: "push" } });
  readonly calls: string[] = [];
  reachable() { return Promise.resolve(true); }
  refresh() { return Promise.resolve(); }
  snapshot() { return Promise.resolve(SNAP); }
  readGrid(paneId: string) { return Promise.resolve(muxOk({ paneId, text: "g", truncated: false, revision: 1 })); }
  typeText(paneId: string, _txt: string) { this.calls.push(`typeText ${paneId}`); return Promise.resolve(muxAck()); }
  writeKeys() { return Promise.resolve(muxAck()); }
  renamePane() { return Promise.resolve(muxAck()); }
  closePane() { return Promise.resolve(muxAck()); }
  setFocus() { return Promise.resolve(muxAck()); }
  createTab() { return Promise.resolve(muxOk({ paneId: "%9", spaceId: "a", spaceLabel: "Agentry", tabId: "t", cwd: "/tmp" })); }
  renameTab() { return Promise.resolve(muxAck()); }
  closeTab() { return Promise.resolve(muxAck()); }
  createSpace() { return Promise.resolve(muxOk({ paneId: "%9", spaceId: "s", spaceLabel: "s", tabId: "t", cwd: "/tmp" })); }
  splitPane() { return Promise.resolve(muxOk({ paneId: "%10", spaceId: "a", spaceLabel: "Agentry", tabId: "t", cwd: "/tmp" })); }
  listSessions() { return Promise.resolve(muxOk([])); }
  watch() { return { close: () => undefined }; }
}

describe("FORK: COLLIE_SHOW_SPACES", () => {
  test("the setting reads as a folded set, and empty means no filter", () => {
    expect(showSpacesSet([])).toBeNull();
    expect(showSpacesSet(["  "])).toBeNull();
    expect([...(showSpacesSet([" Agentry ", "alfred"]) ?? [])]).toEqual(["agentry", "alfred"]);
    expect(loadConfig({ COLLIE_SHOW_SPACES: "Agentry" }).showSpaces).toEqual(["Agentry"]);
    expect(loadConfig({}).showSpaces).toEqual([]);
  });

  test("only the named space, its tabs and its panes reach the snapshot", () => {
    const out = filterSnapshot(SNAP, new Set(["agentry"]));
    expect(out.spaces.map((s) => s.label)).toEqual(["Agentry"]);
    expect(out.tabs.map((t) => t.spaceId)).toEqual(["a"]);
    expect(out.panes.map((p) => p.paneId)).toEqual(["a-p"]);
  });

  test("a session with no named space shows nothing (herdr dev on this machine)", () => {
    const out = filterSnapshot({ spaces: [SNAP.spaces[2]!], tabs: [SNAP.tabs[2]!], panes: [SNAP.panes[2]!] }, new Set(["agentry"]));
    expect(out).toEqual({ spaces: [], tabs: [], panes: [] });
  });

  test("the wrapped adapter narrows snapshot and passes every other verb through", async () => {
    const inner = new FakeAdapter();
    const wrapped = withSpaceFilter(inner, new Set(["agentry"]));
    expect((await wrapped.snapshot()).panes.map((p) => p.paneId)).toEqual(["a-p"]);
    expect(wrapped.capabilities).toBe(inner.capabilities);
    expect(wrapped.mux).toBe("fake");
    await wrapped.typeText("a-p", "hi");
    expect(inner.calls).toEqual(["typeText a-p"]);
  });

  test("unset, the adapter is returned untouched", async () => {
    const inner = new FakeAdapter();
    expect(withSpaceFilter(inner, null)).toBe(inner);
    expect((await inner.snapshot()).panes).toHaveLength(3);
  });
});
