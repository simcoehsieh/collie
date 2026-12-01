/** A categorical Mermaid XY chart. If any clause is outside this grammar, show its source intact. */
export interface ReplyXYChart {
  title: string;
  xTitle: string;
  yTitle: string;
  categories: string[];
  plots: { kind: "bar" | "line"; name: string; values: number[] }[];
  low: number;
  high: number;
}

const NUM = "[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)";
const NUMBER = new RegExp(`^${NUM}$`);
const Y_AXIS = new RegExp(`^y-axis(?: +"([^"]{1,80})")?(?: +(${NUM}) +--> +(${NUM}))?$`, "i");

export function parseReplyXYChart(source: string): ReplyXYChart | null {
  if (source.length > 4096) return null;
  const lines = source.split(/\r?\n/).map((s) => s.trim()).filter((s) => s && !s.startsWith("%% "));
  if (!/^xychart(?:-beta)?(?: +vertical)?$/i.test(lines.shift() ?? "")) return null;
  let title = "";
  let xTitle = "";
  let yTitle = "";
  let categories: string[] | undefined;
  let range: [number, number] | undefined;
  let hasY = false;
  const plots: ReplyXYChart["plots"] = [];
  for (const line of lines) {
    const heading = /^title +(?:"([^"]{1,100})"|([^\s"]+))$/i.exec(line);
    if (heading && !title) {
      title = heading[1] ?? heading[2]!;
      continue;
    }
    const x = /^x-axis(?: +"([^"]{1,80})")? *\[([^[\]]+)\]$/i.exec(line);
    if (x && !categories) {
      xTitle = x[1] ?? "";
      categories = [];
      // Delimiters inside quotes belong to the label. The grammar consumes the entire list.
      const labels = /\s*(?:"([^"]{1,32})"|([^,"\s]{1,32}))\s*(,|$)/y;
      const list = x[2]!;
      while (labels.lastIndex < list.length) {
        const label = labels.exec(list);
        if (!label || (label[3] === "," && labels.lastIndex === list.length)) return null;
        categories.push(label[1] ?? label[2]!);
      }
      continue;
    }
    const y = Y_AXIS.exec(line);
    if (y && !hasY && (y[1] || y[2])) {
      hasY = true;
      yTitle = y[1] ?? "";
      if (y[2] && y[3]) range = [Number(y[2]), Number(y[3])];
      continue;
    }
    const plot = /^(bar|line)(?: +"([^"]{1,60})")? *\[([^[\]]+)\]$/i.exec(line);
    if (!plot || plots.length >= 4) return null;
    const raw = plot[3]!.split(",").map((v) => v.trim());
    if (raw.length > 20 || raw.some((v) => !NUMBER.test(v))) return null;
    const values = raw.map(Number);
    plots.push({ kind: plot[1]!.toLowerCase() === "bar" ? "bar" : "line", name: plot[2] ?? "", values });
  }
  if (!plots.length) return null;
  const count = plots[0]!.values.length;
  if (plots.some((p) => p.values.length !== count) || (categories && categories.length !== count)) return null;
  const values = plots.flatMap((p) => p.values);
  const low = range?.[0] ?? Math.min(0, ...values);
  let high = range?.[1] ?? Math.max(0, ...values);
  if (!range && high === low) high = low + 1;
  if (!(high > low) || !Number.isFinite(high - low) || values.some((v) => !Number.isFinite(v) || v < low || v > high)) return null;
  return { title, xTitle, yTitle, categories: categories ?? plots[0]!.values.map((_, i) => String(i + 1)), plots, low, high };
}
