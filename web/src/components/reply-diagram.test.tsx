import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { parseReplyDiagram } from "@/lib/reply-diagram";
import { ReplyDiagram } from "./reply-diagram";

function renderFence(source: string) {
  const diagram = parseReplyDiagram(source);
  if (!diagram) throw new Error("expected a supported diagram");
  return render(<ReplyDiagram diagram={diagram} label="Diagram" />);
}

describe("ReplyDiagram", () => {
  it("draws shapes, directional links, text labels and an accessible description", () => {
    const { container } = renderFence("flowchart LR\nA[審查] -->|繼續| B{核准}");
    expect(screen.getByRole("img", { name: "Diagram" })).toHaveAccessibleDescription(/審查 → 繼續 → 核准/u);
    expect(container.querySelectorAll("path[marker-end]")).toHaveLength(1);
    expect(container.querySelectorAll("polygon")).toHaveLength(1);
    expect(screen.getByText("繼續")).toBeVisible();
  });

  it("draws a complete circle for a single nonzero slice and lists all values", () => {
    const { container } = renderFence('pie showData title Allocation\n"Tasks": 4\n"Pending": 0');
    expect(screen.getByRole("img", { name: "Allocation" })).toHaveAccessibleDescription(/Tasks.*4.*100%/u);
    expect(container.querySelectorAll("svg circle")).toHaveLength(1);
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });
});
