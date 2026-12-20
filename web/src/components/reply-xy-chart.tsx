import { useId } from "react";
import type { ReplyXYChart } from "@/lib/reply-xy-chart";

const INK = ["var(--primary)", "var(--syntax-entity)", "var(--syntax-property)", "var(--syntax-constant)"] as const;
const NUM = new Intl.NumberFormat(undefined, { maximumSignificantDigits: 8 });

export function ReplyXYPlot({ chart }: { chart: ReplyXYChart }) {
  const descriptionId = useId();
  const { categories, plots, low, high } = chart;
  const ticks = [high, high / 2 + low / 2, low];
  let labels = ticks.map((n) => {
    const formatted = NUM.format(n);
    return formatted.length <= 14 ? formatted : n.toExponential(3);
  });
  if (new Set(labels).size < new Set(ticks).size) labels = ticks.map(String);
  const left = 12 + Math.max(...labels.map((label) => label.length)) * 8;
  const slot = Math.max(48, ...categories.map((name) => Array.from(name).length * 12 + 12));
  const width = Math.max(280, left + slot * categories.length + 12);
  const step = (width - left - 12) / categories.length;
  const bottom = 138;
  const y = (value: number) => bottom - ((value - low) / (high - low)) * 120;
  const x = (i: number) => left + step * (i + 0.5);
  const baseline = y(Math.max(low, Math.min(high, 0)));
  const bars = plots.filter((p) => p.kind === "bar");
  const group = Math.min(48, step * 0.68);
  const barWidth = group / Math.max(1, bars.length);
  const description = plots.map((p) => [p.name || p.kind, ...p.values.map((v, i) => `${categories[i]} ${v}`)].join(", ")).join(". ");
  return (
    <div className="min-w-0 space-y-2 px-3 py-3">
      {chart.title && <p className="font-semibold">{chart.title}</p>}
      {chart.yTitle && <p className="text-xs text-muted-foreground">{chart.yTitle}</p>}
      <div className="content-x-scroll overflow-x-auto">
        <svg role="img" aria-label={chart.title || "Mermaid XY"} aria-describedby={descriptionId} width={width} height={166} viewBox={`0 0 ${width} 166`} className="mx-auto block max-w-none font-content text-[11px] tabular-nums">
          <desc id={descriptionId}>{description}</desc>
          {ticks.map((tick, i) => (
            <g key={i}>
              <line x1={left} x2={width - 12} y1={y(tick)} y2={y(tick)} stroke="var(--border)" />
              <text x={left - 8} y={y(tick) + 4} textAnchor="end" fill="var(--muted-foreground)">{labels[i]}</text>
            </g>
          ))}
          <line x1={left} x2={width - 12} y1={baseline} y2={baseline} stroke="var(--muted-foreground)" />
          {categories.map((name, i) => <text key={i} x={x(i)} y={158} textAnchor="middle" fill="var(--foreground)">{name}</text>)}
          {bars.map((p, index) => (
            <g key={index} fill={INK[plots.indexOf(p)]} fillOpacity={0.78}>
              {p.values.map((v, i) => (
                <rect key={i} x={x(i) - group / 2 + index * barWidth} y={Math.min(y(v), baseline)} width={barWidth - 1} height={Math.abs(y(v) - baseline)}>
                  <title>{categories[i]} · {v}</title>
                </rect>
              ))}
            </g>
          ))}
          {plots.map((p, index) => p.kind === "line" && (
            <g key={index} fill={INK[index]} stroke={INK[index]}>
              <polyline points={p.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" strokeWidth={2} strokeLinejoin="round" />
              {p.values.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={3}><title>{categories[i]} · {v}</title></circle>)}
            </g>
          ))}
        </svg>
      </div>
      {chart.xTitle && <p className="text-center text-xs text-muted-foreground">{chart.xTitle}</p>}
      {plots.some((p) => p.name) && <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {plots.map((p, i) => p.name && <li key={i} className="flex items-center gap-1.5">
          <svg aria-hidden width="12" height="8"><rect width="12" height="8" rx="2" fill={INK[i]} /></svg>{p.name}
        </li>)}
      </ul>}
    </div>
  );
}
