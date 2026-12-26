import { useCallback, useEffect, useMemo, useState } from "react";

import type { ChatFeed } from "@/hooks/use-chat-window";
import type { PaneTranscriptState } from "@/hooks/use-pane-transcript";
import type { ChatWindow } from "@/lib/chat-window";
import { dropPending, HANDOVER_KEEP_MS, unmatched, usePending, type PendingState } from "@/lib/durable-pending";
import type { TranscriptEntry } from "@/lib/types";

// FORK — THE TRANSCRIPT, FED BY THE LIVE WINDOW.
//
// The transcript used to read `/history` when it opened and again when the mirror had held still for
// 1.5 s. A working agent never holds still, so nothing new was drawn until the turn ended, the
// person's own message included. Upstream's Chat body already had both halves of the answer, and this
// module only hands them to the fork's view:
//
//  • The WINDOW (hooks/use-chat-window.ts): the turns that moved since the last answer, on the poll that
//    already runs. A few hundred bytes for a delta, where one history page was up to 1.4 MB.
//  • The PENDING LINES (lib/durable-pending.ts): the composer puts one in the store at the tap, before
//    any request leaves the phone.
//
// `/history` stays the answer for a machine whose Collie has no chat route (`stale`), and only there.

/** Nothing to draw yet. One array, so a pane that is still being asked re-renders nothing. */
const NONE: TranscriptEntry[] = [];

/** The chat window as the transcript view reads a thread. */
export function useLiveTranscript(feed: ChatFeed): PaneTranscriptState {
  const { window, loadOlder, loadingOlder } = feed;
  const { status, hasOlder } = window;
  // A turn the person took back (Esc Esc) is not part of the conversation, as in upstream's stream.
  const entries = useMemo(
    () => (window.entries.length === 0 ? NONE : window.entries.filter((entry) => entry.abandoned !== true)),
    [window.entries],
  );
  return useMemo(
    () => ({
      entries,
      hasMore: hasOlder,
      loading: loadingOlder,
      loadOlder,
      ready: status.kind !== "empty",
      // Turns already in hand stay true when a later answer finds no log: only an empty window says "none".
      unavailable: status.kind === "unavailable" && entries.length === 0,
    }),
    [entries, hasOlder, loadingOlder, loadOlder, status.kind],
  );
}

/** One line of the person's own that the thread does not hold as a turn yet. */
export interface SentLine {
  key: string;
  text: string;
  state: PendingState;
  at?: number;
}

/**
 * What the person sent and the agent has not written back: the messages that wait in the agent's own
 * queue, then the lines still on their way. A line moves from the second to the first in one frame, so
 * the message never leaves the screen.
 */
export function useSentLines(address: string, entries: readonly TranscriptEntry[], live: Pick<ChatWindow, "queued" | "queuedSends"> | undefined): SentLine[] {
  const pending = usePending(address);
  const queued = live?.queued;
  const queuedSends = live?.queuedSends;
  // `returned` is left out of what is drawn: that text stands in the agent's input box again.
  const waiting = useMemo<SentLine[]>(
    () => [
      ...(queued ?? []).map((text, i): SentLine => ({ key: `queued-${i}`, text, state: "sent" })),
      ...(queuedSends ?? []).flatMap((row): SentLine[] =>
        row.state === "returned" ? [] : [{ key: row.requestId, text: row.text, state: row.state === "queued" ? "sent" : "unconfirmed" }],
      ),
    ],
    [queued, queuedSends],
  );
  const queuedTexts = useMemo(
    () => [...(queued ?? []), ...(queuedSends ?? []).map((row) => row.text)],
    [queued, queuedSends],
  );
  // A handed-over line goes after HANDOVER_KEEP_MS even when no answer comes in between.
  const [tick, setTick] = useState(0);
  const { open, done } = useMemo(() => {
    void tick;
    return unmatched(pending, entries, Date.now(), queuedTexts);
  }, [pending, entries, queuedTexts, tick]);
  const handoverAt = open.find((line) => line.handover === true)?.at;
  useEffect(() => {
    if (handoverAt === undefined) return;
    const timer = setTimeout(() => setTick((n) => n + 1), Math.max(0, handoverAt + HANDOVER_KEEP_MS - Date.now()) + 50);
    return () => clearTimeout(timer);
  }, [handoverAt]);
  const doneKey = done.join("\n");
  useEffect(() => {
    if (doneKey !== "") dropPending(address, doneKey.split("\n"));
  }, [address, doneKey]);

  return useMemo(() => {
    // The agent can report a message as queued before the send's own answer lands. One message, one line.
    const left = queuedTexts.map((text) => text.trim());
    const travelling = open.filter((line) => {
      const at = left.indexOf(line.text.trim());
      if (at < 0) return true;
      left.splice(at, 1);
      return false;
    });
    return [
      ...waiting,
      ...travelling.map((line): SentLine => ({ key: line.requestId, text: line.text, state: line.state, at: line.at })),
    ];
  }, [waiting, open, queuedTexts]);
}

/** The turns to draw, whether earlier ones are held, and the act that shows more of them. */
export interface TurnWindow {
  shown: TranscriptEntry[];
  more: boolean;
  grow: () => void;
}

/**
 * Which turns to draw: a window that starts at a TURN and not at a count. A count slides when a turn is
 * added at the end, and that takes a turn away above a person who is reading further up.
 */
export function useTurnWindow(entries: TranscriptEntry[], first: number, step: number): TurnWindow {
  const [from, setFrom] = useState<string | null>(null);
  const held = from === null ? -1 : entries.findIndex((entry) => entry.uuid === from);
  const start = held >= 0 ? held : Math.max(0, entries.length - first);
  const startId = entries[start]?.uuid ?? null;
  useEffect(() => {
    if (held < 0 && startId !== null) setFrom(startId);
  }, [held, startId]);
  const shown = useMemo(() => (start === 0 ? entries : entries.slice(start)), [entries, start]);
  const grow = useCallback(() => {
    const next = entries[Math.max(0, start - step)];
    if (next !== undefined) setFrom(next.uuid);
  }, [entries, start, step]);
  return { shown, more: start > 0, grow };
}
