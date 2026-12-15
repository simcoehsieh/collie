// FORK: no "Add a pane" column at the end of the wide strip (lib/fork-shape.ts `FORK_WIDE_ADD_COLUMN_ON`).
// This file turns the gate off and pins that the strip's geometry measures no add column, so the scroll range
// ends at the last pane and a sideways scroll past it finds nothing. The column itself is not drawn
// (components/wide-layout.tsx reads the same gate).

import { describe, expect, it, vi } from "vitest";

import { stripGeometry } from "./wide-layout";

vi.mock("@/lib/fork-shape", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/fork-shape")>()),
  FORK_WIDE_ADD_COLUMN_ON: false,
}));

describe("the wide strip without its add column (fork)", () => {
  it("ends the strip at its last pane: no add width, the content is the panes alone", () => {
    const g = stripGeometry([1], 1200, true);
    expect(g.addWidth).toBe(0);
    expect(g.contentWidth).toBe(1200);
    const two = stripGeometry([0.5, 0.5], 1200, true);
    expect(two.addWidth).toBe(0);
    expect(two.contentWidth).toBe(1200);
  });
});
