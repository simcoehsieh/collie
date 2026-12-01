import { Fragment, useMemo } from "react";

import { TokenLine } from "@/components/ui/token-line";
import { CopyableBlock } from "@/components/ui/copyable-block";
import { diffLineKind, DIFF_ROW_TONE } from "@/components/ui/diff-lines";
import { useFileTokens } from "@/hooks/use-file-tokens";
import { HIGHLIGHT_MAX_LINES, languageForPath, type SyntaxLang, type SyntaxToken } from "@/lib/diff-highlight";
import { splitHighlight } from "@/lib/transcript-search";
import { cn } from "@/lib/utils";

// Most fence names are already file extensions. The remaining common language names map to the
// same grammars that Files loads on demand. Unknown labels are still shown as the author wrote them.
const FENCE_LANGUAGES = new Map<string, SyntaxLang>([
  ["typescript", "typescript"], ["javascript", "javascript"], ["python", "python"],
  ["rust", "rust"], ["shell", "shell"], ["kotlin", "kotlin"], ["ruby", "ruby"],
  ["csharp", "csharp"], ["c#", "csharp"], ["c++", "cpp"], ["console", "shell"],
]);

type CodeProps = { text: string; lang: string; query: string; className: string };

const MAX_FENCE_CHARS = 65_536;

/** Match against the original characters, so a match crossing two syntax tokens is one mark. */
function CodeLine({ text, tokens, query }: { text: string; tokens?: readonly SyntaxToken[] | null; query: string }) {
  if (query === "") return tokens ? <TokenLine tokens={tokens} /> : text;
  const pieces = splitHighlight(text, query);
  if (!pieces.some((piece) => piece.hit)) return tokens ? <TokenLine tokens={tokens} /> : text;
  const sourceTokens = tokens ?? [];
  let tokenIndex = 0;
  let offset = 0;
  return pieces.map((piece, i) => {
    const slice: SyntaxToken[] = [];
    let remaining = piece.text.length;
    while (remaining > 0 && tokenIndex < sourceTokens.length) {
      const token = sourceTokens[tokenIndex]!;
      const count = Math.min(remaining, token.value.length - offset);
      if (count > 0) slice.push({ type: token.type, value: token.value.slice(offset, offset + count) });
      remaining -= count;
      offset += count;
      if (offset === token.value.length) {
        tokenIndex++;
        offset = 0;
      }
    }
    const content = slice.length ? <TokenLine tokens={slice} /> : piece.text;
    return piece.hit
      ? <mark key={i} className="rounded-sm bg-find text-inherit">{content}</mark>
      : <Fragment key={i}>{content}</Fragment>;
  });
}

/** A reply's fence, drawn entirely with text nodes. Copy and selection retain the literal newlines. */
export function ReplyCode({ text, lang, query, className }: CodeProps) {
  const lines = useMemo(() => text.length > MAX_FENCE_CHARS ? [] : text.split("\n"), [text]);
  const label = lang.toLowerCase();
  const diff = /(?:^|\.)(?:patch|diff)$/.test(label);
  const language = languageForPath(lang) ?? FENCE_LANGUAGES.get(label) ?? languageForPath(`source.${label}`);
  const inBudget = lines.length > 0 && lines.length <= HIGHLIGHT_MAX_LINES;
  // A pasted multi-line find still marks the entire match, including the original line break.
  const plain = !inBudget || query.trim().includes("\n") || (!diff && language === null);
  const tokens = useFileTokens(lines, plain ? null : language);
  return (
    <CopyableBlock text={text}>
      {lang && (
        <div className="flex min-h-7 items-center rounded-t-md border border-b-0 border-border bg-muted/60 px-2 pr-9 font-mono text-[11px] text-muted-foreground">
          <span className="truncate">{lang}</span>
        </div>
      )}
      <pre className={cn(className, lang && "rounded-t-none")}>
        <code className="block w-max min-w-full">
          {plain ? <CodeLine text={text} query={query} /> : lines.map((line, i) => {
            const body = <CodeLine text={line} tokens={tokens?.[i]} query={query} />;
            // The two filename records in a unified patch are metadata; their signs are literal.
            const kind = diff ? (/^(---|\+\+\+)\s/.test(line) ? "hunk" : diffLineKind(line)) : null;
            return (
              <Fragment key={i}>
                {i > 0 && "\n"}
                {kind ? <span data-diff-line={kind} className={cn("inline-block min-w-full", DIFF_ROW_TONE[kind])}>{body}</span> : body}
              </Fragment>
            );
          })}
        </code>
      </pre>
    </CopyableBlock>
  );
}
