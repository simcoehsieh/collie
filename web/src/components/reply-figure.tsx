import { useMemo } from "react";
import { ReplyCode } from "@/components/reply-code";
import { ReplyDiagram } from "@/components/reply-diagram";
import { ReplyXYPlot } from "@/components/reply-xy-chart";
import { CopyableBlock } from "@/components/ui/copyable-block";
import { useLocale } from "@/hooks/use-locale";
import { t } from "@/lib/i18n";
import { parseReplyDiagram } from "@/lib/reply-diagram";
import { parseReplyXYChart } from "@/lib/reply-xy-chart";

export function ReplyFigure({ text, lang, className }: { text: string; lang: string; className: string }) {
  useLocale();
  const diagram = useMemo(() => parseReplyDiagram(text), [text]);
  const chart = useMemo(() => diagram ? null : parseReplyXYChart(text), [diagram, text]);
  if (!diagram && !chart) return <ReplyCode text={text} lang={lang} className={className} query="" />;
  return (
    <CopyableBlock text={text} className="max-w-full">
      <figure className="min-w-0 overflow-hidden rounded-md border border-border bg-card">
        <figcaption className="flex min-h-9 items-center border-b border-border bg-muted/50 px-3 pr-12 font-mono text-xs font-medium text-muted-foreground">Mermaid</figcaption>
        {diagram && <ReplyDiagram diagram={diagram} label="Mermaid" />}
        {chart && <ReplyXYPlot chart={chart} />}
        <details className="border-t border-border">
          <summary className="min-h-11 cursor-pointer content-center px-3 py-2 text-xs font-medium text-muted-foreground focus-visible:outline-ring">{t("files.view.source")}</summary>
          <pre className="content-x-scroll overflow-x-auto border-t border-border bg-muted/50 px-3 py-2 font-mono text-xs leading-relaxed"><code>{text}</code></pre>
        </details>
      </figure>
    </CopyableBlock>
  );
}
