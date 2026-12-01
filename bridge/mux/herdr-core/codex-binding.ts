// New Codex TUIs publish their current thread in both native display surfaces. A verified legacy
// pane can carry a local registration bound to its foreground process and conversation title.
// Both paths resolve an explicit ID inside the configured journal roots.
import { createHash } from "node:crypto";
import { realpath } from "node:fs/promises";
import { basename, isAbsolute } from "node:path";
import type { BeaconLiveness } from "../../beacon/reader.ts";
import { codexRolloutCwd, isCodexSessionId } from "../../journal/codex.ts";
import type { AgentSessionRef, TranscriptSource } from "../../journal/types.ts";
import { LEADING_STATUS_GLYPH } from "../../session-title.ts";
import type { MuxPane } from "../types.ts";
import type { WireForeground } from "./client.ts";
import { absoluteCwd } from "./layout.ts";

// Codex 0.172 terminal_title renders each item in at most 32 characters: 29 plus "...".
const TITLE_ID = /^(.*?) \| ([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{5})\.\.\.$/u;
const FULL_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u;

/** Machine-only trailing title item, kept out of the caption sent to the phone. */
export function nativeCodexTitle(raw: string): { title: string; prefix: string } | null {
  if (raw.length > 1024) return null;
  const tail = TITLE_ID.exec(raw.trim());
  if (!tail || TITLE_ID.test(tail[1]!)) return null;
  return { title: tail[1]!, prefix: tail[2]! };
}

/** The native composer footer only. A conversation, shell output or a partial footer supplies no id. */
export function codexFooterId(viewport: string, prefix: string): string | null {
  if (viewport.length > 256 * 1024) return null;
  const rows = viewport.trimEnd().split("\n").slice(-14);
  // Codex may draw the shortcut help one row below the status line.
  let end = rows.length - 1;
  if (/^\s*(?:← for agents · )?\? for shortcuts(?: {2,}(?:⚠[^\n]{0,128}|Plan mode))?\s*$/u.test(rows[end] ?? "")) end--;
  if (end < 1 || !rows.slice(0, end).some((row) => /^\s*›(?:\s|$)/u.test(row))) return null;
  const fields = (rows[end] ?? "").trim().split(" · ");
  // With the agents picker available, Codex appends these after the configured status items.
  if (/^(?:[A-Za-z0-9+⇧⌘↑↓←→⏎-]{1,24}) for agents$/u.test(fields.at(-1) ?? "")) fields.pop();
  if (fields.at(-1) === "Main [default]") fields.pop();
  const id = fields.at(-1) ?? "";
  return FULL_ID.test(id) && id.slice(0, 29) === prefix ? id : null;
}

export interface CodexPanePin {
  readonly ref: AgentSessionRef;
  readonly pid: number;
  readonly started: number;
  readonly cwd: string;
}

function threadTitle(raw: string): string | null {
  if (raw.length > 1024 || /\p{C}/u.test(raw)) return null;
  const title = raw.trim().replace(/^[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]\s+/u, "").replace(LEADING_STATUS_GLYPH, "").trim();
  const subject = title.split(" | ", 1)[0]?.trim() ?? "";
  if (!/[\p{L}\p{N}]/u.test(subject) || /^(?:codex(?: cli)?|openai codex|new (?:chat|thread)|ready|working|idle)$/iu.test(subject)) return null;
  return title;
}

/** Hash the complete meaningful title (the working spinner changes every frame). For registrars too. */
export function codexPaneTitleHash(raw: string): string | null {
  const title = threadTitle(raw);
  return title === null ? null : createHash("sha256").update(title).digest("hex");
}

export function nativeCodexPin(pane: MuxPane, foreground: WireForeground | null | undefined, labels: Readonly<Record<string, string>> | undefined, home: string): CodexPanePin | null {
  if (pane.agent !== "codex" || pane.agentSession !== undefined || foreground?.name !== "codex" || labels === undefined) return null;
  const session = labels["collie.codex.session"];
  if (session === undefined || !isCodexSessionId(session)) return null;
  const pid = foreground.pid;
  if (pid === undefined || !Number.isSafeInteger(pid) || pid <= 0 || String(pid) !== labels["collie.codex.pid"]) return null;
  const rawStart = labels["collie.codex.started"];
  const started = Number(rawStart);
  if (!Number.isSafeInteger(started) || started <= 0 || String(started) !== rawStart) return null;
  const cwd = absoluteCwd(foreground.cwd, home);
  if (cwd === "" || cwd !== pane.cwd) return null;
  const title = threadTitle(pane.terminalTitle ?? "");
  if (title === null) return null;
  const subject = title.split(" | ", 1)[0]!.trim().toLowerCase();
  if (subject === basename(cwd).toLowerCase() || subject === pane.spaceLabel.toLowerCase()) return null;
  if (codexPaneTitleHash(pane.terminalTitle ?? "") !== labels["collie.codex.title"]) return null;
  return { ref: { kind: "id", value: session.toLowerCase() }, pid, started, cwd };
}

/** Validate only a pin for a pane already admitted by the snapshot's workspace filter. */
export async function verifiedCodexRef(pin: CodexPanePin, source: Pick<TranscriptSource, "resolve">, liveness: BeaconLiveness): Promise<AgentSessionRef | null> {
  try {
    if (await liveness.startTimeOf(pin.pid) !== pin.started) return null;
    return await verifiedCodexRollout(pin.ref, pin.cwd, source);
  } catch {
    return null;
  }
}

export async function verifiedCodexRollout(ref: AgentSessionRef, cwd: string, source: Pick<TranscriptSource, "resolve">): Promise<AgentSessionRef | null> {
  try {
    // resolve() enforces each configured Codex root's realpath containment, including cached hits.
    const path = await source.resolve(ref);
    if (path === null) return null;
    const recorded = await codexRolloutCwd(path, ref.value);
    if (recorded === null || !isAbsolute(recorded)) return null;
    const [actual, expected] = await Promise.all([realpath(cwd), realpath(recorded)]);
    return actual === expected ? ref : null;
  } catch {
    return null;
  }
}
