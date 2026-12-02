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
export const REPLY_PEEK_CHARS = 120;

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
    const line = firstProseLine(prose);
    if (line === "") continue;
    return { text: line.length > max ? `${line.slice(0, max).trimEnd()}…` : line, turn: entry.uuid };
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
