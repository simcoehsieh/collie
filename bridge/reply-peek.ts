// FORK — WHAT THE AGENT ACTUALLY SAID, for the push that says it finished.
//
// "claude is done · ai-live · /home/s/git/ai-live" is a notification you have to open to learn
// anything from. The agent's last message almost always opens with the answer — "All 114 tests pass",
// "Blocked: the migration needs a password", "Done; the diff is in three files" — and one line of it
// is the difference between a buzz you act on and a buzz you clear.
//
// BRIDGE-SIDE, AND SHAPED LIKE `prompt-peek.ts` FOR THE SAME REASONS. The phone is asleep when this
// runs, so the only place the journal can be read is here. It is asked ONCE, for a single outstanding
// `done` alert, after the coordinator's debounce has already decided the alert is real — so a herd of
// panes flapping costs no journal reads at all, and a digest ("3 agents done") costs none either.
// A failure is silence: the push goes out with the body it always had.
//
// IT IS PURE. The fs half lives at the call site (bridge/index.ts builds the ref, the store and the
// adapter, exactly as the history route does), so the grammar question this module answers — "which
// turn, and which line of it" — is table-testable with no temp files.

import type { TranscriptEntry } from "./journal/types.ts";

/**
 * How much of the line rides in the push.
 *
 * Apple caps a whole payload at 4 KB and a phone's lock screen shows roughly two lines collapsed, so
 * the budget is the SCREEN's and not the transport's. 120 characters is about two lines at a phone's
 * body size, which is what an operator reads without unlocking.
 */
export const REPLY_PEEK_CHARS = 600;

/** Markdown furniture that carries no words: a heading's hashes, a bullet, a quote, emphasis runs. */
const LEADING_MARKUP = /^[#>\s]*(?:[-*+]\s+|\d+[.)]\s+)?/u;

/**
 * One line of prose out of a turn: the first line that says something.
 *
 * A reply routinely opens with a fenced block, a heading or a bullet, so "the first line" taken
 * literally is often "```" or "## Summary". Lines are walked until one has letters or digits left
 * after its markup is stripped — which is the same "is there content here" test the fold in
 * `web/src/lib/latest-reply.ts` makes, for the same reason.
 */
export function firstProseLine(text: string): string {
  // FORK (2026-12-02): a table row is skipped on the first pass. The operator's agents answer
  // "table first", so the opening line was routinely a header row ("| 項目 | 結果 |") — words, but not
  // the answer. A reply that is nothing but a table falls back to its first row, trimmed of pipes.
  const prose = proseLine(text, true);
  return prose !== "" ? prose : proseLine(text, false);
}

const TABLE_ROW = /^\s*\|/u;

function proseLine(text: string, skipTables: boolean): string {
  for (const raw of text.split("\n")) {
    if (TABLE_ROW.test(raw)) {
      if (skipTables) continue;
      const row = raw.trim().replace(/^\|/u, "").replace(/\|$/u, "").trim();
      if (/[\p{L}\p{N}]/u.test(row)) return row.replace(/[*_`]+/gu, "").replace(/\s+/gu, " ");
      continue;
    }
    const line = raw.replace(LEADING_MARKUP, "").replace(/[*_`]+/gu, "").trim();
    if (line === "") continue;
    if (!/[\p{L}\p{N}]/u.test(line)) continue; // a rule, a fence, a row of dashes
    return line.replace(/\s+/gu, " ");
  }
  return "";
}

/**
 * The newest assistant turn's opening line, clamped, or null when there is nothing to say.
 *
 * `null` and not `""` on purpose: the caller has a body it would otherwise send unchanged, and
 * "there is no line" has to be distinguishable from "the line is empty" so it never ships a push
 * whose body is a stray separator.
 */
export function replyFirstLine(
  entries: readonly TranscriptEntry[],
  max: number = REPLY_PEEK_CHARS,
): string | null {
  return replyLine(entries, max)?.text ?? null;
}

/**
 * The line AND the turn it came from.
 *
 * `turn` is the journal's own id for the assistant turn (its paging cursor — stable across reads of
 * the same log, journal/types.ts), and it is what lets the sink say "I already pushed this one": a
 * pane whose status flaps `done` → `idle` → `done` with no new turn in between has not finished
 * anything new, and the same line buzzing the phone twice is the bug this field exists to stop
 * (2026-09-11: "in the app, one push, then the same one again a few seconds later").
 */
export interface ReplyLine {
  readonly text: string;
  readonly turn: string;
}

export function replyLine(entries: readonly TranscriptEntry[], max: number = REPLY_PEEK_CHARS): ReplyLine | null {
  for (let i = entries.length - 1; i >= 0; i--) {
    const entry = entries[i];
    if (entry === undefined || entry.role !== "assistant") continue;
    // Prose only. Thinking is not what the agent said to you, and a tool call is not speech — the
    // same filter `replyProse` applies on the phone.
    const prose = entry.parts
      .filter((part) => part.kind === "text")
      .map((part) => part.text)
      .join("\n");
    // FORK (2026-12-02): the opening LINES, not the opening line — the push splits them into a
    // one-line title and a body the lock screen wraps (splitHeadline), so one line was too little.
    const line = proseExcerpt(prose, max);
    if (line === "") continue;
    // No ellipsis: splitHeadline measures what fits and keeps whole sentences, so the text only has
    // to hold enough of the reply's opening paragraphs to choose from.
    return { text: line, turn: entry.uuid };
  }
  return null;
}

/**
 * FORK: {@link replyLine} over a member's `GET /api/pane/:id/history` answer, read through the crew
 * link (the lead pushes for a member's panes, and the member's journal is not on the lead's disk).
 *
 * The body crossed a network, so it is checked rather than trusted: anything that is not an
 * `available: true` page with an `entries` array is null, and so is any entry that is not shaped like
 * a transcript turn. Null leaves the push's body as it was.
 */
export function memberReplyLine(body: unknown, max: number = REPLY_PEEK_CHARS): ReplyLine | null {
  if (typeof body !== "object" || body === null) return null;
  const page = body as { available?: unknown; entries?: unknown };
  if (page.available !== true || !Array.isArray(page.entries)) return null;
  const entries: TranscriptEntry[] = [];
  for (const raw of page.entries as unknown[]) {
    if (typeof raw !== "object" || raw === null) continue;
    const entry = raw as { role?: unknown; uuid?: unknown; parts?: unknown };
    if (typeof entry.role !== "string" || typeof entry.uuid !== "string" || !Array.isArray(entry.parts)) continue;
    const parts = (entry.parts as unknown[]).filter(
      (part): part is { kind: "text"; text: string } =>
        typeof part === "object" && part !== null && (part as { kind?: unknown }).kind === "text" && typeof (part as { text?: unknown }).text === "string",
    );
    // SAFETY: only `role`, `uuid` and the text parts are read by replyLine, and each was checked above.
    entries.push({ ...(raw as TranscriptEntry), parts });
  }
  return replyLine(entries, max);
}

/**
 * FORK (2026-12-02): the reply's opening prose paragraphs, cleaned, until `max` characters are held.
 *
 * Paragraphs stay apart ("\n\n"): splitHeadline takes the key point from the FIRST one. Fenced code
 * and Markdown table rows are dropped, and so is a lead-in line ending in a colon, which only
 * introduces the table or list that follows. Each line loses its markup as in {@link firstProseLine}.
 * A reply that is nothing but a table falls back to that function.
 */
export function proseExcerpt(text: string, max: number = REPLY_PEEK_CHARS): string {
  const paragraphs: string[][] = [[]];
  let length = 0;
  let fenced = false;
  for (const raw of text.split("\n")) {
    if (/^\s*(?:```|~~~)/u.test(raw)) {
      fenced = !fenced;
      continue;
    }
    if (fenced) continue;
    if (raw.trim() === "" || TABLE_ROW.test(raw)) {
      if (paragraphs.at(-1)!.length > 0) paragraphs.push([]);
      if (length >= max) break;
      continue;
    }
    const line = raw.replace(LEADING_MARKUP, "").replace(/[*_`]+/gu, "").trim().replace(/\s+/gu, " ");
    if (line === "" || !/[\p{L}\p{N}]/u.test(line)) continue;
    if (/[：:]$/u.test(line)) continue;
    paragraphs.at(-1)!.push(line);
    length += line.length;
  }
  const joined = paragraphs
    .filter((p) => p.length > 0)
    .map((p) => p.join(" "))
    .join("\n\n");
  return joined !== "" ? joined : firstProseLine(text);
}

/**
 * How much a phone shows without cutting, in display columns (a CJK character or full-width mark is
 * two, anything else one). Measured on Simcoe's iPhone lock screen, 2026-12-02: the bold title held
 * about 30 columns beside the time, and the body four lines of about 38 columns each before iOS added
 * its own "…". The budgets sit a little under both, so iOS never has to cut.
 */
export const TITLE_COLUMNS = 28;
export const BODY_COLUMNS = 140;

/** Display columns of `text`: two for East Asian wide and full-width characters, one for the rest. */
export function columns(text: string): number {
  let width = 0;
  for (const ch of text) {
    width += /[\u1100-\u115F\u2E80-\u303E\u3041-\u33FF\u3400-\u4DBF\u4E00-\u9FFF\uA000-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFF60\uFFE0-\uFFE6]/u.test(ch) ? 2 : 1;
  }
  return width;
}

/** Sentences of a paragraph, each keeping its closing mark. */
function sentences(paragraph: string): string[] {
  return (paragraph.match(/[^。！？!?]+(?:[。！？!?]+|$)|[。！？!?]+/gu) ?? []).map((x) => x.trim()).filter((x) => x !== "");
}

/** Clauses of a sentence, each keeping its trailing comma, colon or semicolon. */
function clauses(sentence: string): string[] {
  // A full-width mark always ends a clause. A half-width one only when a space or the end follows it:
  // "16:06", "1,000" and "a;b" are one word, and splitting them put "Codex 16" in a title and "06 用完…"
  // in the body (2026-12-02).
  return (sentence.match(/(?:[^，、；：,;:]|[,;:](?!\s|$))+(?:[，、；：]+|[,;:]+(?=\s|$)|$)/gu) ?? [])
    .map((x) => x.trim())
    .filter((x) => x !== "");
}

/** Joins pieces, with a space only between two pieces that are not CJK at the seam. */
function joinPieces(pieces: readonly string[]): string {
  let out = "";
  for (const piece of pieces) {
    if (out === "") out = piece;
    else out += columns(out.slice(-1)) === 2 || columns(piece.slice(0, 1)) === 2 ? piece : ` ${piece}`;
  }
  return out;
}

/** A title or body must not end on a comma or colon: the pause mark is dropped. */
function closed(text: string): string {
  return text.replace(/[，、；：,;:\s]+$/u, "");
}

/**
 * The longest run of whole `pieces` from the start that fits in `budget` columns, and the rest.
 * When not even the first piece fits it is split into its clauses and tried again; a single clause
 * wider than the budget is cut at the last space inside it, or at the budget, with no ellipsis.
 */
function fit(pieces: readonly string[], budget: number): { taken: string[]; rest: string[] } {
  const taken: string[] = [];
  let i = 0;
  for (; i < pieces.length; i++) {
    // Measured as shown: a trailing pause mark is dropped by `closed`, so it does not count.
    if (columns(closed(joinPieces([...taken, pieces[i]!]))) > budget) break;
    taken.push(pieces[i]!);
  }
  if (taken.length > 0 || i >= pieces.length) return { taken, rest: pieces.slice(i) };
  const first = pieces[0]!;
  const parts = clauses(first);
  if (parts.length > 1) {
    const inner = fit(parts, budget);
    return { taken: inner.taken, rest: [joinPieces(inner.rest), ...pieces.slice(1)] };
  }
  let cut = 0;
  let width = 0;
  for (const ch of first) {
    width += columns(ch);
    if (width > budget) break;
    cut += ch.length;
  }
  const space = first.lastIndexOf(" ", cut);
  if (space > cut / 3) cut = space;
  return { taken: [first.slice(0, cut).trim()], rest: [first.slice(cut).trim(), ...pieces.slice(1)].filter((x) => x !== "") };
}

/**
 * FORK (2026-12-02): a reply as a push's title and body, measured so iOS never has to cut either.
 * Simcoe: "不要有 ... 應該量好長度讓回覆精簡取重點".
 *
 * The key point is the reply's FIRST paragraph (the agents here open with the conclusion). The title
 * is its first sentence, or as many of that sentence's clauses as fit {@link TITLE_COLUMNS}. The body
 * is what follows in the same paragraph, whole sentences only, as many as fit {@link BODY_COLUMNS}; a
 * paragraph that the title used up lends the body the next paragraph's opening instead. Nothing is
 * ever cut with an ellipsis: a sentence that does not fit is left out.
 */
export function splitHeadline(text: string): { title: string; body: string } {
  const paragraphs = text.split(/\n{2,}/u).map((p) => p.trim()).filter((p) => p !== "");
  if (paragraphs.length === 0) return { title: "", body: "" };
  const lead = sentences(paragraphs[0]!);
  const head = fit(lead.slice(0, 1), TITLE_COLUMNS);
  const title = closed(joinPieces(head.taken));
  let rest = [...head.rest, ...lead.slice(1)];
  if (rest.length === 0 && paragraphs.length > 1) rest = sentences(paragraphs[1]!);
  const body = closed(joinPieces(fit(rest, BODY_COLUMNS).taken));
  return { title, body };
}
