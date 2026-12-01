import type { SyntaxToken } from "@/lib/diff-highlight";

/**
 * The ink per token kind (`--syntax-*` in index.css, AA on plain and tinted rows in both themes).
 * Colour only: no weight and no italic, so a coloured line has the same glyphs and the same line
 * boxes as the plain one it replaces. Kinds with no entry keep the row's own ink.
 */
const TOKEN_TONE = new Map<SyntaxToken["type"], string>([
  ["keyword", "text-syntax-keyword"],
  ["string", "text-syntax-string"],
  ["class", "text-syntax-constant"],
  ["property", "text-syntax-property"],
  ["entity", "text-syntax-entity"],
  ["comment", "text-syntax-comment"],
]);

/**
 * A line's tokens as spans, neighbours of the same ink merged into one. Text nodes only.
 *
 * Reply fences, file previews and diff views share this ink map.
 */
export function TokenLine({ tokens }: { tokens: readonly SyntaxToken[] }) {
  const runs: { tone: string | undefined; text: string }[] = [];
  for (const token of tokens) {
    const tone = TOKEN_TONE.get(token.type);
    const last = runs.at(-1);
    if (last && last.tone === tone) last.text += token.value;
    else runs.push({ tone, text: token.value });
  }
  return runs.map((run, i) => (
    <span key={i} className={run.tone}>
      {run.text}
    </span>
  ));
}
