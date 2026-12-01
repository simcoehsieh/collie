import { render, within } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { MarkdownText } from "./markdown-text";
import { parseReplyXYChart } from "@/lib/reply-xy-chart";

const xy = [
  "xychart-beta", 'title "每月成長"', 'x-axis "月份" ["Jan, Feb", Mar, Apr]',
  'y-axis "件數" -20 --> 20', 'bar "實際" [-5, 0, 12]', 'line "預估" [-8, 4, 10]',
].join("\n");
const fence = (lang: string, text: string) => ["```" + lang, text, "```"].join("\n");

describe("rich Markdown in a reply", () => {
  it("shows every series and preserves the original Mermaid in Source and Find", async () => {
    const { container, rerender } = render(<MarkdownText text={fence("mermaid", xy)} stretches />);
    const page = within(container);
    const chart = await page.findByRole("img", { name: "每月成長" });
    expect(chart.querySelectorAll("rect")).toHaveLength(3);
    expect(chart.querySelectorAll("circle")).toHaveLength(3);
    expect(chart.querySelector("desc")?.textContent).toContain("Jan, Feb -5");
    expect(container.querySelector("details code")?.textContent).toBe(xy);
    rerender(<MarkdownText text={fence("mermaid", xy)} query="xychart-beta" stretches />);
    expect(container.querySelector("mark")?.textContent).toBe("xychart-beta");
  });

  it.each([
    "line [1, 2]\nline [3]",
    "x-axis [A, B]\nbar [1]",
    'y-axis "n" 1 --> 3\nline [-8, 2]',
    "bar [12cats, 16]",
    "x-axis [a,,b]\nbar [1,2]",
    "bar [1,2]\nclick A",
  ])("falls back as a whole for unsupported data: %s", (body) => {
    expect(parseReplyXYChart("xychart\n" + body)).toBeNull();
  });

  it("gives a zero series a finite plotting range", () => {
    expect(parseReplyXYChart("xychart\nbar [0,0]")).toMatchObject({ low: 0, high: 1 });
  });

  it("aligns numeric columns while honoring explicit Markdown alignment and mixed cells", () => {
    const { container } = render(<MarkdownText text={"|時間|次數|版本|分數|\n|---|---|---|:---|\n|12/1|1,024|2|90%|\n|12/2|—|beta|95%|"} />);
    const columns = within(container).getAllByRole("columnheader");
    expect(columns[0]).toHaveClass("text-left");
    expect(columns[1]).toHaveClass("text-right", "tabular-nums");
    expect(columns[2]).toHaveClass("text-left");
    expect(columns[3]).toHaveClass("text-left", "tabular-nums");
  });

  it("keeps an example written in a longer fence literal, including shorter fences", () => {
    const body = fence("mermaid", "flowchart LR\nA --> B");
    const { container } = render(<MarkdownText text={["````text", body, "````"].join("\n")} />);
    expect(container.querySelector("pre code")?.textContent).toBe(body);
    expect(within(container).queryByRole("img")).toBeNull();
  });
});
