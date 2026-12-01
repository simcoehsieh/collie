// A diagram in a reply is untrusted text. Recognize a small, complete Mermaid document or
// leave the entire fence to the ordinary code renderer. No HTML, directives, links or CSS.
type Direction = "TD" | "TB" | "BT" | "LR" | "RL";
type NodeOutline = "box" | "round" | "diamond" | "circle" | "stadium";
interface FlowNode { id: string; label: string; outline: NodeOutline }
interface FlowEdge { from: string; to: string; label: string; line: string }
export interface FlowDiagram {
  kind: "flow";
  direction: Direction;
  nodes: FlowNode[];
  edges: FlowEdge[];
  ranks: Map<string, number>;
}
export interface PieDiagram {
  kind: "pie";
  title: string;
  showData: boolean;
  slices: { label: string; value: number }[];
  total: number;
}
export type ReplyDiagramData = FlowDiagram | PieDiagram;

const MAX_NODES = 24;
const MAX_EDGES = 36;
const MAX_LABEL = 80;
const NODE_DELIMITERS: readonly [string, string, NodeOutline][] = [
  ["((", "))", "circle"], ["([", "])", "stadium"], ["[", "]", "box"], ["(", ")", "round"], ["{", "}", "diamond"],
];
const RESERVED_ID = /^(?:end|subgraph|direction|click|style|class|classDef|linkStyle|accTitle|accDescr)$/i;

function plainLabel(text: string): boolean {
  return text.length > 0 && text.length <= MAX_LABEL && !/[<>\p{Cc}]/u.test(text);
}

function takeNode(input: string): { node: FlowNode; explicit: boolean; rest: string } | null {
  const id = /^[\p{L}\p{N}_]+(?:-[\p{L}\p{N}_]+)*/u.exec(input)?.[0];
  if (!id || !plainLabel(id) || RESERVED_ID.test(id)) return null;
  const tail = input.slice(id.length).trimStart();
  const outline = NODE_DELIMITERS.find(([open]) => tail.startsWith(open));
  if (!outline) return { node: { id, label: id, outline: "box" }, explicit: false, rest: tail };
  const [open, close, kind] = outline;
  const body = tail.slice(open.length);
  const quoted = body.startsWith('"');
  const closing = quoted ? '"' + close : close;
  const end = body.indexOf(closing, quoted ? 1 : 0);
  if (end < 0) return null;
  const label = body.slice(quoted ? 1 : 0, end).trim();
  // Unsupported nested outlines, markdown labels and escaped quotes should stay in the source view.
  if (!plainLabel(label) || /["`]/u.test(label) || (!quoted && /[[\]{}()]/u.test(label))) return null;
  // Mermaid uses slashes inside square brackets for parallelograms and trapezoids.
  if (!quoted && kind === "box" && /^[\\/]/u.test(label)) return null;
  return { node: { id, label, outline: kind }, explicit: true, rest: body.slice(end + closing.length).trimStart() };
}

function parseFlow(direction: Direction, lines: string[]): FlowDiagram | null {
  const nodes = new Map<string, FlowNode>();
  const edges: FlowEdge[] = [];
  for (const line of lines) {
    // A statement is one line (or ends in a semicolon). A semicolon inside a quoted label is text.
    for (const statement of line.match(/(?:[^";]|"[^"]*")+/gu) ?? []) {
      let rest = statement.trim();
      if (!rest) continue;
      let previous = "";
      let link = "";
      let label = "";
      for (;;) {
        const next = takeNode(rest);
        if (!next) return null;
        if (next.explicit || !nodes.has(next.node.id)) nodes.set(next.node.id, next.node);
        if (previous) edges.push({ from: previous, to: next.node.id, label, line: link });
        if (nodes.size > MAX_NODES || edges.length > MAX_EDGES) return null;
        if (!next.rest) break;
        const arrow = /^(-->|---|-\.->|==>)(?:\s*\|([^|]*)\|)?\s*/u.exec(next.rest);
        // Mermaid's open-circle and cross arrowheads immediately follow three dashes.
        if (/^---[ox]/u.test(next.rest)) return null;
        if (arrow) {
          link = arrow[1];
          label = arrow[2]?.trim() ?? "";
          rest = next.rest.slice(arrow[0].length);
        } else {
          // The named-arrow form is "-- text -->". Find the delimiter once even in malformed input.
          const end = next.rest.indexOf("-->", 3);
          if (!/^--\s/u.test(next.rest) || end < 4 || !/\s/u.test(next.rest[end - 1])) return null;
          link = "-->";
          label = next.rest.slice(2, end).trim();
          if (!label) return null;
          rest = next.rest.slice(end + 3).trimStart();
        }
        if (label.startsWith('"') && label.endsWith('"')) label = label.slice(1, -1);
        if (label && (!plainLabel(label) || /["`]/u.test(label))) return null;
        previous = next.node.id;
      }
    }
  }
  if (!nodes.size) return null;

  // Longest path from any root gives each node its layer. A cycle cannot be drawn by this layout.
  const ranks = new Map<string, number>();
  const incoming = new Map([...nodes.keys()].map((id) => [id, 0]));
  for (const edge of edges) incoming.set(edge.to, incoming.get(edge.to)! + 1);
  const queue = [...nodes.keys()].filter((id) => !incoming.get(id));
  for (const id of queue) {
    const rank = ranks.get(id) ?? 0;
    ranks.set(id, rank);
    for (const edge of edges.filter((e) => e.from === id)) {
      ranks.set(edge.to, Math.max(ranks.get(edge.to) ?? 0, rank + 1));
      const count = incoming.get(edge.to)! - 1;
      incoming.set(edge.to, count);
      if (!count) queue.push(edge.to);
    }
  }
  if (queue.length !== nodes.size) return null;
  return { kind: "flow", direction, nodes: [...nodes.values()], edges, ranks };
}

function parsePie(header: string, lines: string[]): PieDiagram | null {
  const heading = /^pie(?:\s+(showData))?(?:\s+title\s+(.+))?$/iu.exec(header);
  if (!heading) return null;
  let title = heading[2]?.trim() ?? "";
  if (!title && /^title\s+/iu.test(lines[0] ?? "")) title = lines.shift()!.replace(/^title\s+/iu, "").trim();
  if ((title && !plainLabel(title)) || !lines.length || lines.length > 12) return null;
  const slices: PieDiagram["slices"] = [];
  let total = 0;
  for (const line of lines) {
    const match = /^"([^"]+)"\s*:\s*(\d+(?:\.\d+)?)\s*;?$/u.exec(line);
    if (!match || !plainLabel(match[1]) || slices.some((slice) => slice.label === match[1])) return null;
    const value = Number(match[2]);
    if (!Number.isFinite(value)) return null;
    slices.push({ label: match[1], value });
    total += value;
  }
  return total > 0 && Number.isFinite(total) ? { kind: "pie", title, showData: !!heading[1], slices, total } : null;
}

export function parseReplyDiagram(text: string): ReplyDiagramData | null {
  if (text.length > 6000 || text.includes("%%{")) return null;
  const lines = text.split(/\r?\n/u).map((line) => line.trim()).filter((line) => line && !line.startsWith("%%"));
  const first = lines.shift();
  if (!first) return null;
  if (/^pie\b/iu.test(first)) return parsePie(first, lines);
  const header = /^(?:flowchart|graph)\s+(TD|TB|BT|LR|RL)(?:\s*;\s*(.*))?$/u.exec(first);
  if (!header) return null;
  if (header[2]) lines.unshift(header[2]);
  // Check balanced quotes before splitting statements, so an unmatched quote cannot disappear.
  if (lines.some((line) => (line.match(/"/gu)?.length ?? 0) % 2 !== 0)) return null;
  // SAFETY: the header expression accepts exactly these five literal Mermaid directions.
  return parseFlow(header[1] as Direction, lines);
}

// Estimate display units rather than UTF-16 length so Chinese and narrow Latin labels both fit.
export function diagramTextWidth(text: string): number {
  return [...text].reduce((width, ch) => width + (/[^\p{Script=Latin}\p{ASCII}]/u.test(ch) ? 14 : 8), 0);
}

function wrapLabel(label: string): string[] {
  const lines: string[] = [];
  let current = "";
  for (const part of label.split(/(\s+|[^\p{Script=Latin}\p{ASCII}])/u)) {
    if (!part) continue;
    if (current && diagramTextWidth(current + part) > 144) {
      lines.push(current.trimEnd());
      current = "";
    }
    for (const ch of part) {
      if (current && diagramTextWidth(current + ch) > 144) {
        lines.push(current.trimEnd());
        current = "";
      }
      if (current || ch.trim()) current += ch;
    }
  }
  if (current) lines.push(current.trimEnd());
  return lines;
}

interface Point { x: number; y: number }
interface PlacedNode extends FlowNode, Point { w: number; h: number; lines: string[] }
interface Slot extends Point { w: number; h: number }

// Leave an empty slot wherever a long edge crosses an intermediate layer. This keeps it from
// passing through a node. Every segment therefore only needs a bend in the gap between layers.
export function layoutReplyFlow(flow: FlowDiagram) {
  const horizontal = flow.direction === "LR" || flow.direction === "RL";
  const reverse = flow.direction === "BT" || flow.direction === "RL";
  const layers: Slot[][] = Array.from({ length: Math.max(...flow.ranks.values()) + 1 }, () => []);
  const byId = new Map<string, PlacedNode>();
  for (const node of flow.nodes) {
    const lines = wrapLabel(node.label);
    const textWidth = Math.max(...lines.map(diagramTextWidth), 28);
    let w = textWidth + 28;
    let h = Math.max(34, lines.length * 17 + 14);
    if (node.outline === "diamond") { w *= 1.6; h *= 1.6; }
    if (node.outline === "circle") { w = Math.ceil(Math.hypot(textWidth + 12, h)); h = w; }
    const placed = { ...node, x: 0, y: 0, w, h, lines };
    byId.set(node.id, placed);
    layers[flow.ranks.get(node.id)!].push(placed);
  }
  const routes = flow.edges.map((edge) => {
    const points: Slot[] = [byId.get(edge.from)!];
    for (let rank = flow.ranks.get(edge.from)! + 1; rank < flow.ranks.get(edge.to)!; rank++) {
      const slot = { x: 0, y: 0, w: 8, h: 8 };
      layers[rank].push(slot);
      points.push(slot);
    }
    points.push(byId.get(edge.to)!);
    return { edge, points };
  });
  const breadth = (slot: Slot) => horizontal ? slot.h : slot.w;
  const depth = (slot: Slot) => horizontal ? slot.w : slot.h;
  const spans = layers.map((layer) => layer.reduce((sum, slot) => sum + breadth(slot), (layer.length - 1) * 20));
  const margin = 18;
  const widestLabel = Math.max(0, ...flow.edges.map((edge) => diagramTextWidth(edge.label)));
  const cross = Math.max(...spans, horizontal ? 0 : widestLabel) + 2 * margin;
  const gap = horizontal ? Math.max(46, widestLabel + 22) : 56;
  let along = margin;
  layers.forEach((layer, index) => {
    const size = Math.max(...layer.map(depth));
    let offset = (cross - spans[index]) / 2;
    for (const slot of layer) {
      const center = along + size / 2;
      const across = offset + breadth(slot) / 2;
      slot.x = horizontal ? center : across;
      slot.y = horizontal ? across : center;
      offset += breadth(slot) + 20;
    }
    along += size + gap;
  });
  along += margin - gap;
  if (reverse) {
    for (const layer of layers) for (const slot of layer) {
      if (horizontal) slot.x = along - slot.x;
      else slot.y = along - slot.y;
    }
  }
  const sign = reverse ? -1 : 1;
  const edges = routes.map(({ edge, points }) => {
    const coords = points.map(({ x, y }) => ({ x, y }));
    const first = coords[0], last = coords[coords.length - 1];
    const end = points[points.length - 1];
    if (horizontal) { first.x += sign * points[0].w / 2; last.x -= sign * end.w / 2; }
    else { first.y += sign * points[0].h / 2; last.y -= sign * end.h / 2; }
    let path = `M ${first.x} ${first.y}`;
    for (let i = 1; i < coords.length; i++) {
      const a = coords[i - 1], b = coords[i];
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      path += horizontal ? ` C ${mx} ${a.y} ${mx} ${b.y} ${b.x} ${b.y}` : ` C ${a.x} ${my} ${b.x} ${my} ${b.x} ${b.y}`;
    }
    const middle = Math.floor(coords.length / 2);
    const x = (coords[middle].x + coords[middle - 1].x) / 2;
    const y = (coords[middle].y + coords[middle - 1].y) / 2;
    return { from: edge.from, to: edge.to, label: edge.label, line: edge.line, path, x, y };
  });
  return { width: horizontal ? along : cross, height: horizontal ? cross : along, nodes: [...byId.values()], edges };
}
