// FORK: no machine name in a pane header (lib/fork-shape.ts `FORK_HEADER_HOST_ON`). Every pane this
// install shows lives on one crew member, so the header's "⊟ <host>" beside the pane's name said the same
// thing on every pane. This file turns the gate off and pins that a member's pane header draws no host
// chip while the cache reading's row is still mounted.

import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";

import type { AgentView } from "@/lib/types";
import { fixtureAgents, fixtureServers } from "@/test/handlers";
import { withHeaderHost } from "@/test/header-host";
import { AgentChat } from "./agent-chat";
import { CrewProvider } from "./crew-provider";

vi.mock("@/lib/fork-shape", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/fork-shape")>()),
  FORK_HEADER_HOST_ON: false,
}));

beforeAll(() => {
  if (!Element.prototype.scrollTo) Element.prototype.scrollTo = () => {};
});

describe("the pane header without the machine name (fork)", () => {
  it("draws no host chip on a crew member's pane", async () => {
    const host = fixtureServers[1]!.id;
    const agent: AgentView = { ...fixtureAgents[0]!, host };
    const router = createMemoryRouter([
      {
        path: "/",
        element: withHeaderHost(
          <CrewProvider servers={fixtureServers}>
            <AgentChat
              paneId={agent.paneId}
              agent={agent}
              agents={[agent]}
              shellPanes={[]}
              tabs={[]}
              text="hello"
              revision={1}
              onBack={vi.fn()}
              onSelect={vi.fn()}
              scope={{ host }}
            />
          </CrewProvider>,
        ),
      },
    ]);
    const { container } = render(<RouterProvider router={router} />);
    const meta = await screen.findAllByText((_, el) => el?.getAttribute("data-slot") === "pane-meta");
    expect(meta.length).toBeGreaterThan(0);
    expect(container.querySelectorAll('[data-slot="pane-meta"] [aria-label^="Host:" i]')).toHaveLength(0);
    expect(screen.queryAllByLabelText(/host:/i)).toHaveLength(0);
  });
});
