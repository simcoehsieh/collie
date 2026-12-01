import { describe, expect, it } from "vitest";
import { layoutReplyFlow, parseReplyDiagram } from "./reply-diagram";

describe("reply Mermaid fences", () => {
  it("preserves IDs, shapes, Chinese and edge labels across declarations and chained edges", () => {
    const flow = parseReplyDiagram('flowchart TD; start(["開始"]) --> b{要繼續嗎？}; b -->|是| c; b -- 否 --> d((完成))\nc["下一步; 然後完成"]');
    expect(flow?.kind).toBe("flow");
    if (flow?.kind !== "flow") throw new Error("expected a flow diagram");
    expect(flow.nodes.map((n) => [n.id, n.label, n.outline])).toEqual([
      ["start", "開始", "stadium"], ["b", "要繼續嗎？", "diamond"], ["c", "下一步; 然後完成", "box"], ["d", "完成", "circle"],
    ]);
    expect(flow.edges.map((e) => [e.from, e.to, e.label])).toEqual([["start", "b", ""], ["b", "c", "是"], ["b", "d", "否"]]);
  });

  it.each(["TD", "TB", "BT", "LR", "RL"])("draws connected edges in the requested %s direction", (direction) => {
    const flow = parseReplyDiagram(`graph ${direction}\nA-->B-->C\nA-.->C`);
    if (flow?.kind !== "flow") throw new Error("expected a flow diagram");
    const { nodes, edges } = layoutReplyFlow(flow);
    expect(edges).toHaveLength(3);
    expect(edges[2].path.match(/ C /gu)).toHaveLength(2);
    const axis = direction === "LR" || direction === "RL" ? "x" : "y";
    const diff = nodes[2][axis] - nodes[0][axis];
    expect(direction === "RL" || direction === "BT" ? diff < 0 : diff > 0).toBe(true);
  });

  it.each([
    "flowchart TD\nA-->B\nclassDef root color:red",
    "flowchart TD\nA-->B\nclick B callback",
    'flowchart TD\nA["<a href=/test>hi</a>"]',
    "%%{init: {}}%%\ngraph TD\nA",
    "flowchart TD\nA-->B-->A",
    'flowchart TD\nA-->"B',
    "graph TD\nA-->B & C",
    "graph TD\nA:::red",
    "graph TD\nA@{shape: rect}",
    "graph TD\nA-->B\nsubgraph Cluster",
    "graph TD\nA -->",
    "graph TD\nA---oB",
    "graph TD\nA[/parallelogram/]",
    "graph TD\nA--" + " ".repeat(5000) + "missing arrow",
    "graph TD\nA[",
    "graph TD\nA --> B  % garbage",
    'flowchart TD\n' + Array.from({ length: 25 }, (_, i) => `A${i}`).join("\n"),
    "pie\n\"infinite\": " + "9".repeat(400),
    'pie\n"one": 0',
    'pie\n"one": 1\n"one": 2',
    'pie\n"one": 1\n"two": -2',
  ])("keeps all of an unsupported fence as source", (source) => {
    expect(parseReplyDiagram(source)).toBeNull();
  });

  it("accepts a pie with values, optional title and full-line comments", () => {
    expect(parseReplyDiagram('pie showData\n%% note\ntitle 工作分配\n"程式": 1.5\n"測試": 0.5')).toEqual({
      kind: "pie", showData: true, title: "工作分配", total: 2,
      slices: [{ label: "程式", value: 1.5 }, { label: "測試", value: 0.5 }],
    });
  });
});
