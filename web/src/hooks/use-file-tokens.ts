import { useEffect, useMemo, useState } from "react";

import { HIGHLIGHT_MAX_LINES, highlightFile, highlightFileNow, type RowTokens, type SyntaxLang } from "@/lib/diff-highlight";

/**
 * The lines' syntax tokens, once sugar-high has loaded, or null until then and for a file with no
 * known language or one past the cap. The first file of a language draws plain and takes colour when
 * the highlighter arrives; after that the colour is computed in the same render as the rows.
 */
export function useFileTokens(lines: readonly string[], lang: SyntaxLang | null): RowTokens | null {
  const colourable = lang !== null && lines.length <= HIGHLIGHT_MAX_LINES;
  const now = useMemo(() => (colourable && lang !== null ? highlightFileNow(lines, lang) : null), [colourable, lines, lang]);
  const [done, setDone] = useState<{ lines: readonly string[]; lang: SyntaxLang; tokens: RowTokens } | null>(null);
  useEffect(() => {
    if (!colourable || lang === null || now !== null) return;
    let live = true;
    const colour = async () => {
      try {
        const tokens = await highlightFile(lines, lang);
        if (live) setDone({ lines, lang, tokens });
      } catch {
        // No highlighter (offline, a stale chunk): the plain lines are the whole answer.
      }
    };
    void colour();
    return () => {
      live = false;
    };
  }, [colourable, now, lines, lang]);
  return now ?? (done?.lines === lines && done.lang === lang ? done.tokens : null);
}
