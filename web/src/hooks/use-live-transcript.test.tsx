import { act, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PaneTranscriptContent } from "@/components/pane-transcript";
import type { ChatFeed } from "@/hooks/use-chat-window";
import { useLiveTranscript, useSentLines, useTurnWindow } from "@/hooks/use-live-transcript";
import { EMPTY_CHAT_WINDOW, type ChatWindow } from "@/lib/chat-window";
import { __resetPending, addPending, handOverPending, pendingLines, setPendingState } from "@/lib/durable-pending";
import { paneScopeKey } from "@/lib/scope";
import type { ChatEntry } from "@/lib/types";

// The transcript follows the live window and shows the person's own message at the tap. The defect these
// pin (2026-12-27): nothing the person sent was on the phone until the agent had finished its turn.

const AT = Date.parse("2026-12-27T09:00:00Z");
const KEY = paneScopeKey(undefined, "w1:p1");
let seq = 0;
const turn = (uuid: string, role: "user" | "assistant", text: string, at = AT): ChatEntry => ({
  uuid, role, ts: new Date(at).toISOString(), seq: seq++, parts: [{ kind: "text", text }],
});
const live = (over: Partial<ChatWindow> = {}): ChatWindow => ({ ...EMPTY_CHAT_WINDOW, status: { kind: "live" }, gen: 1, rev: 1, ...over });
const feedOf = (window: ChatWindow): ChatFeed => ({ window, loadOlder: () => {}, loadingOlder: false, asked: 1, answered: 1, tried: true });
const send = (text: string, id = "calm-1", at = AT, seen: string[] = []) =>
  addPending(KEY, { requestId: id, text, at, state: "sending", seen: new Set(seen) });

function Thread({ window, onSentLine }: { window: ChatWindow; onSentLine?: () => void }) {
  const transcript = useLiveTranscript(feedOf(window));
  return <PaneTranscriptContent paneId="w1:p1" agent="claude" working transcript={transcript} live={window} onSentLine={onSentLine} onShowTerminal={() => {}} />;
}

beforeEach(() => {
  __resetPending();
  vi.useFakeTimers({ now: AT + 1000 });
});
afterEach(() => vi.useRealTimers());

describe("the person's own message in the transcript", () => {
  it("stands at the end of the thread at the tap, while the agent works, and brings the reader there", () => {
    const onSentLine = vi.fn();
    const window = live({ entries: [turn("a", "assistant", "on it")] });
    render(<Thread window={window} onSentLine={onSentLine} />);
    expect(onSentLine).not.toHaveBeenCalled();
    act(() => send("measure the slow part"));
    expect(screen.getByText("measure the slow part")).toBeInTheDocument();
    expect(onSentLine).toHaveBeenCalledTimes(1);
  });

  it("is drawn on a thread with no turn yet, in place of the empty line", () => {
    render(<Thread window={live()} />);
    act(() => send("hello"));
    expect(screen.getByText("hello")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /show the terminal/i })).toBeNull();
  });

  it("gives way to the agent's own row for it: one line, and the store forgets it", () => {
    const first = turn("a", "assistant", "on it");
    const { rerender } = render(<Thread window={live({ entries: [first] })} />);
    act(() => send("measure the slow part", "calm-1", AT, ["a"]));
    rerender(<Thread window={live({ rev: 2, entries: [first, turn("u", "user", "measure the slow part")] })} />);
    expect(screen.getAllByText("measure the slow part")).toHaveLength(1);
    expect(document.querySelector('[data-slot="transcript-pending"]')).toBeNull();
    expect(pendingLines(KEY)).toHaveLength(0);
  });

  it("an older turn with other words never answers it", () => {
    const old = turn("old", "user", "an older question", AT - 60_000);
    const { result } = renderHook(() => useSentLines(KEY, [old], live()));
    act(() => send("a new question"));
    expect(result.current.map((line) => line.text)).toEqual(["a new question"]);
  });

  it("is one line while it waits in the agent's queue, before and after the send is answered", () => {
    const none = live();
    const queued = live({ rev: 2, queued: ["next, the docs"] });
    const { result, rerender } = renderHook(({ window }) => useSentLines(KEY, window.entries, window), { initialProps: { window: none } });
    act(() => send("next, the docs"));
    expect(result.current).toHaveLength(1);
    rerender({ window: queued });
    expect(result.current.map((line) => line.text)).toEqual(["next, the docs"]);
    act(() => handOverPending(KEY, "calm-1"));
    expect(result.current.map((line) => line.text)).toEqual(["next, the docs"]);
    rerender({ window: live({ rev: 3, entries: [turn("u", "user", "next, the docs", AT + 90_000)] }) });
    expect(result.current).toHaveLength(0);
  });

  it("two equal messages, one queued and one on its way, are two lines", () => {
    const { result } = renderHook(() => useSentLines(KEY, [], live({ queued: ["go on"] })));
    act(() => {
      send("go on", "calm-1");
      setPendingState(KEY, "calm-1", "sent");
      send("go on", "calm-2");
    });
    expect(result.current).toHaveLength(2);
  });
});

describe("useLiveTranscript", () => {
  it("tells 'not asked yet' from 'no transcript', and keeps turns a later answer cannot find", () => {
    const { result, rerender } = renderHook(({ window }) => useLiveTranscript(feedOf(window)), { initialProps: { window: EMPTY_CHAT_WINDOW } });
    expect(result.current).toMatchObject({ ready: false, unavailable: false });
    rerender({ window: { ...EMPTY_CHAT_WINDOW, status: { kind: "unavailable", reason: "no-log" } } });
    expect(result.current).toMatchObject({ ready: true, unavailable: true });
    rerender({ window: live({ status: { kind: "unavailable", reason: "no-log" }, entries: [turn("a", "assistant", "kept")] }) });
    expect(result.current.unavailable).toBe(false);
    expect(result.current.entries).toHaveLength(1);
  });

  it("leaves out a turn the person took back", () => {
    const taken: ChatEntry = { ...turn("u", "user", "never mind"), abandoned: true };
    const { result } = renderHook(() => useLiveTranscript(feedOf(live({ entries: [taken] }))));
    expect(result.current.entries).toHaveLength(0);
  });
});

describe("useTurnWindow", () => {
  const turns = (n: number, prefix = "t") => Array.from({ length: n }, (_, i) => turn(`${prefix}${i}`, "assistant", String(i)));

  it("keeps its first turn while the thread grows at the end", () => {
    const all = turns(12);
    const { result, rerender } = renderHook(({ entries }) => useTurnWindow(entries, 5, 3), { initialProps: { entries: all.slice(0, 10) } });
    expect(result.current.shown.map((e) => e.uuid)).toEqual(["t5", "t6", "t7", "t8", "t9"]);
    rerender({ entries: all });
    expect(result.current.shown.map((e) => e.uuid)).toEqual(["t5", "t6", "t7", "t8", "t9", "t10", "t11"]);
    act(() => result.current.grow());
    expect(result.current.shown[0]?.uuid).toBe("t2");
    act(() => result.current.grow());
    expect(result.current).toMatchObject({ more: false });
  });

  it("starts again at the recent end on another pane's thread", () => {
    const { result, rerender } = renderHook(({ entries }) => useTurnWindow(entries, 2, 3), { initialProps: { entries: turns(4) } });
    rerender({ entries: turns(9, "other-t") });
    expect(result.current.shown.map((e) => e.uuid)).toEqual(["other-t7", "other-t8"]);
  });
});
