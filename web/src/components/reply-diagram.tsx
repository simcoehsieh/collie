import { useId, useMemo } from "react";

import { diagramTextWidth, layoutReplyFlow, type FlowDiagram, type PieDiagram, type ReplyDiagramData } from "@/lib/reply-diagram";

const FLOW_INK = ["var(--primary)", "var(--syntax-property)", "var(--syntax-entity)", "var(--syntax-constant)"];

function FlowChart({ diagram, label }: { diagram: FlowDiagram; label: string }) {
  const { nodes, edges, width, height } = useMemo(() => layoutReplyFlow(diagram), [diagram]);
  const marker = `arrow-${useId().replace(/[^a-zA-Z0-9_-]/gu, "")}`;
  const minX = Math.min(0, ...edges.map((edge) => edge.x - diagramTextWidth(edge.label) / 2 - 6));
  const viewWidth = Math.max(width, ...edges.map((edge) => edge.x + diagramTextWidth(edge.label) / 2 + 6)) - minX;
  const names = new Map(nodes.map((node) => [node.id, node.label]));
  const relationships = edges.map((edge) => [names.get(edge.from), edge.label, names.get(edge.to)].filter(Boolean).join(" → "));
  return (
    <div className="max-h-[38rem] max-w-full overflow-auto overscroll-x-contain">
      <svg role="img" aria-label={label} aria-describedby={marker + "-desc"} viewBox={`${minX} 0 ${viewWidth} ${height}`}
        className="mx-auto block h-auto max-w-none text-foreground"
        style={{ width: `clamp(${Math.round(viewWidth * 0.84)}px, 100%, ${Math.ceil(viewWidth)}px)` }}>
        <desc id={marker + "-desc"}>{[...names.values()].join(", ")}. {relationships.join(". ")}</desc>
        <defs>
          <marker id={marker} markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto" markerUnits="userSpaceOnUse">
            <path d="M 0 0 L 7 3.5 L 0 7 Z" fill="var(--muted-foreground)" />
          </marker>
        </defs>
        {edges.map((edge, i) => (
          <path key={i} d={edge.path} fill="none" stroke="var(--muted-foreground)"
            strokeWidth={edge.line === "==>" ? 2.8 : 1.6} strokeDasharray={edge.line === "-.->" ? "4 3" : undefined}
            markerEnd={edge.line === "---" ? undefined : `url(#${marker})`} />
        ))}
        {edges.map((edge, i) => edge.label && (
          <text key={i} x={edge.x} y={edge.y + 4} textAnchor="middle" fontSize="12" fill="currentColor"
            stroke="var(--background)" strokeWidth="5" strokeLinejoin="round" paintOrder="stroke">{edge.label}</text>
        ))}
        {nodes.map(({ id, outline, x, y, w, h, lines }) => (
          <g key={id} transform={`translate(${x} ${y})`}>
            <g style={{ color: FLOW_INK[(diagram.ranks.get(id) ?? 0) % FLOW_INK.length] }}
              fill="color-mix(in srgb, currentColor 9%, var(--card))" stroke="currentColor" strokeWidth="1.4">
              {outline === "circle" ? <circle r={w / 2} /> : outline === "diamond"
                ? <polygon points={`0,${-h / 2} ${w / 2},0 0,${h / 2} ${-w / 2},0`} />
                : <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={outline === "stadium" ? h / 2 : outline === "round" ? 10 : 3} />}
            </g>
            <text textAnchor="middle" fontSize="13" fontWeight="500" fill="currentColor">
              {lines.map((line, i) => <tspan key={i} x={0} y={(i - (lines.length - 1) / 2) * 17 + 4.5}>{line}</tspan>)}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

const PIE_COLORS = ["var(--status-info)", "var(--status-done)", "var(--status-working)", "var(--status-blocked)", "var(--status-idle)", "var(--primary)"];

function circlePoint(angle: number): string {
  return `${50 + 46 * Math.cos(angle)} ${50 + 46 * Math.sin(angle)}`;
}

function ReplyPie({ diagram, label }: { diagram: PieDiagram; label: string }) {
  const legend = useId();
  const title = diagram.title || label;
  let start = -Math.PI / 2;
  const slices = diagram.slices.map(({ label: name, value }, index) => {
    const fraction = value / diagram.total;
    const end = start + fraction * 2 * Math.PI;
    const path = `M 50 50 L ${circlePoint(start)} A 46 46 0 ${fraction > 0.5 ? 1 : 0} 1 ${circlePoint(end)} Z`;
    const middle = (start + end) / 2;
    start = end;
    return { name, value, fraction, path, x: 50 + 30 * Math.cos(middle), y: 50 + 30 * Math.sin(middle), color: PIE_COLORS[index % PIE_COLORS.length] };
  });
  return (
    <div className="px-3 py-2">
      {diagram.title && <p className="mb-2 text-sm font-medium">{diagram.title}</p>}
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
        <svg role="img" aria-label={title} aria-describedby={legend} viewBox="0 0 100 100" className="block w-28 max-w-full shrink-0">
          {slices.map((slice, index) => slice.fraction > 0 && (
            <g key={slice.name} fill={slice.color} stroke="var(--background)" strokeWidth="1">
              {slice.fraction === 1 ? <circle cx="50" cy="50" r="46" /> : <path d={slice.path} />}
              {slice.fraction >= 0.07 && <text x={slice.x} y={slice.y + 3} textAnchor="middle" fontSize="9"
                fontWeight="600" fill="var(--background)" stroke="none">{index + 1}</text>}
            </g>
          ))}
        </svg>
        <ol id={legend} className="min-w-0 list-none space-y-1 p-0 text-xs">
          {slices.map((slice, i) => (
            <li key={slice.name} className="flex items-baseline gap-2">
              <span aria-hidden="true" className="tabular-nums font-semibold" style={{ color: slice.color }}>{i + 1}</span>
              <span className="min-w-0 flex-1 break-words">{slice.name}</span>
              <span className="whitespace-nowrap tabular-nums text-muted-foreground">
                {diagram.showData && `${slice.value} · `}{Math.round(slice.fraction * 1000) / 10}%
              </span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export function ReplyDiagram({ diagram, label = "Mermaid" }: { diagram: ReplyDiagramData; label?: string }) {
  return diagram.kind === "flow" ? <FlowChart diagram={diagram} label={label} /> : <ReplyPie diagram={diagram} label={label} />;
}
