import { render, screen } from "@testing-library/react";

import { AgentList } from "./agent-list";
import type { AgentView } from "@/lib/types";

// The phone showed React error #310 after the 1.32.2 merge (2026-12-15): the list returned its empty state
// before the hold-and-drag hook, so the first render that had panes called one hook more than the one before.
// The dashboard starts empty while the first snapshot loads, so every open of the app took this path.
function agent(paneId: string): AgentView {
  return {
    paneId,
    workspaceId: "w0",
    workspaceLabel: "work",
    workspaceNumber: 1,
    tabId: "w0:t1",
    agent: "claude",
    status: "idle",
    cwd: "/home/k/proj",
    focused: false,
  };
}

describe("the dashboard list keeps one hook order", () => {
  test.each([
    ["without a move route", {}],
    ["with the move and parent routes", { onMove: vi.fn(), onParent: vi.fn(), onHold: vi.fn() }],
  ])("an empty list that then gets panes renders them, %s", (_name, routes) => {
    const { rerender } = render(<AgentList agents={[]} onOpen={vi.fn()} order="place" {...routes} />);
    rerender(<AgentList agents={[agent("w0:p1")]} onOpen={vi.fn()} order="place" {...routes} />);
    expect(screen.getAllByText("work").length).toBeGreaterThan(0);
  });
});
