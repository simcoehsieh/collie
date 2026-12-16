// FORK: no machine name on a dashboard row (lib/fork-shape.ts `FORK_ROW_HOST_ON`). Every pane this
// install shows lives on one crew member, so the row's "⊟ <host>" said the same thing on every line.
// This file turns the gate off and pins that a crew row draws no host chip while PaneMeta without
// hostInHeading still names the machine (the header's own gate is FORK_HEADER_HOST_ON).

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AgentCard } from "./agent-card";
import { CrewProvider } from "./crew-provider";
import { PaneMeta } from "./pane-meta";
import { fixtureAgents, fixtureServers } from "@/test/handlers";

vi.mock("@/lib/fork-shape", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/fork-shape")>()),
  FORK_ROW_HOST_ON: false,
}));

const crew = ({ children }: { children: React.ReactNode }) => (
  <CrewProvider servers={fixtureServers}>{children}</CrewProvider>
);

describe("the dashboard row without the machine name (fork)", () => {
  it("draws no host chip on a crew member's row", () => {
    const host = fixtureServers[1]!.id;
    render(<AgentCard agent={{ ...fixtureAgents[0]!, host }} onClick={() => {}} />, { wrapper: crew });
    expect(screen.queryAllByLabelText(/host:/i)).toHaveLength(0);
  });

  it("still names the machine where PaneMeta is not told the heading has it", () => {
    const host = fixtureServers[1]!.id;
    render(<PaneMeta host={host} cache={undefined} />, { wrapper: crew });
    expect(screen.queryAllByLabelText(/host:/i)).toHaveLength(1);
  });
});
