import { useMemo, type ComponentType } from "react";
import { CopyableBlock } from "@/components/ui/copyable-block";
import { spansText, type MdBlock, type MdSpan } from "@/lib/markdown";

type TableBlock = Extract<MdBlock, { kind: "table" }>;
const NUMBER_CELL = /^[+−-]?(?:[$€£¥₹₩]\s*)?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?\s*%?$/u;
const EMPTY_CELL = /^(?:[—–-]|n\/a)?$/i;

function columnStyles(block: TableBlock): string[] {
  return block.align.map((align, i) => {
    let numeric = false;
    for (const row of block.rows) {
      const value = spansText(row[i] ?? []).trim();
      if (EMPTY_CELL.test(value)) continue;
      numeric = NUMBER_CELL.test(value);
      if (!numeric) break;
    }
    const direction = align ?? (numeric ? "right" : "left");
    const cls = direction === "right" ? "text-right" : direction === "center" ? "text-center" : "text-left";
    return numeric ? `${cls} tabular-nums whitespace-nowrap` : cls;
  });
}

export function ReplyTable({ block, Cell }: { block: TableBlock; Cell: ComponentType<{ spans: MdSpan[] }> }) {
  const styles = useMemo(() => columnStyles(block), [block]);
  return (
    <CopyableBlock text={block.source} className="w-fit max-w-full">
      <div className="content-x-scroll max-w-full overflow-x-auto rounded-md border border-border">
        <table className="w-max border-collapse text-sm leading-relaxed">
          <thead className="border-b border-rule bg-muted">
            <tr>{block.header.map((cell, i) => (
              <th scope="col" key={i} className={`max-w-[48ch] px-3 py-2 text-xs font-semibold text-foreground last:pr-11 ${styles[i]}`}><Cell spans={cell} /></th>
            ))}</tr>
          </thead>
          <tbody>{block.rows.map((row, r) => (
            <tr key={r} className="border-b border-border last:border-0 even:bg-muted/35">
              {row.map((cell, i) => (
                <td key={i} className={`max-w-[48ch] px-3 py-1.5 align-top last:pr-11 ${styles[i]}`}><Cell spans={cell} /></td>
              ))}
            </tr>
          ))}</tbody>
        </table>
      </div>
    </CopyableBlock>
  );
}
