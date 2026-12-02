import { describe, expect, test } from "bun:test";

import { firstProseLine, HEADLINE_CHARS, memberReplyLine, proseExcerpt, splitHeadline, replyFirstLine, replyLine, REPLY_PEEK_CHARS } from "./reply-peek.ts";
import type { TranscriptEntry } from "./journal/types.ts";

// The grammar half of the `done` push body. What is pinned here is what the operator sees on a lock
// screen: the first line that says SOMETHING, never a fence, a heading marker or a bullet glyph.

const say = (text: string): TranscriptEntry => ({
  uuid: "a",
  ts: "2026-09-11T09:00:00.000Z",
  role: "assistant",
  parts: [{ kind: "text", text }],
});

describe("firstProseLine", () => {
  test("takes the first line that has words in it", () => {
    expect(firstProseLine("All 114 tests pass.\nDetails below.")).toBe("All 114 tests pass.");
  });

  test("skips a fence, a rule and a heading's furniture", () => {
    expect(firstProseLine("```\n---\n## Summary\nThe migration applied cleanly.")).toBe("Summary");
  });

  test("strips a bullet and an ordered marker but keeps the words", () => {
    expect(firstProseLine("- Ran the suite\n- Pushed")).toBe("Ran the suite");
    expect(firstProseLine("1. Ran the suite")).toBe("Ran the suite");
  });

  test("drops emphasis runs rather than shipping asterisks to a lock screen", () => {
    expect(firstProseLine("**Blocked:** the migration needs a password")).toBe(
      "Blocked: the migration needs a password",
    );
  });

  test("collapses wrapped whitespace into one line", () => {
    expect(firstProseLine("  Done   after\ttwo tries")).toBe("Done after two tries");
  });

  test("answers empty for text with nothing to say", () => {
    expect(firstProseLine("")).toBe("");
    expect(firstProseLine("```\n***\n")).toBe("");
  });

  test("keeps a non-Latin line, which the letter test must not exclude", () => {
    expect(firstProseLine("## 完成\n測試全過")).toBe("完成");
  });
});

describe("replyFirstLine", () => {
  test("reads the NEWEST assistant turn, not the first", () => {
    expect(replyFirstLine([say("older"), say("newer")])).toBe("newer");
  });

  test("walks back past a turn that is only tool traffic", () => {
    const toolOnly: TranscriptEntry = {
      uuid: "t",
      ts: "",
      role: "assistant",
      parts: [{ kind: "tool", name: "Bash", summary: "git log" }],
    };
    expect(replyFirstLine([say("the answer"), toolOnly])).toBe("the answer");
  });

  test("ignores thinking — it is not what the agent said to you", () => {
    const thought: TranscriptEntry = {
      uuid: "k",
      ts: "",
      role: "assistant",
      parts: [{ kind: "thinking", text: "hmm, the cache is stale" }],
    };
    expect(replyFirstLine([say("done"), thought])).toBe("done");
  });

  test("ignores a user turn, however recent", () => {
    const asked: TranscriptEntry = {
      uuid: "u",
      ts: "",
      role: "user",
      parts: [{ kind: "text", text: "run the suite" }],
    };
    expect(replyFirstLine([say("on it"), asked])).toBe("on it");
  });

  test("null when there is nothing to say, so the body stays what it was", () => {
    expect(replyFirstLine([])).toBeNull();
    expect(replyFirstLine([say("```\n```")])).toBeNull();
  });

  test("clamps to the lock screen's budget and marks the cut", () => {
    const line = replyFirstLine([say("x".repeat(400))]);
    expect(line).toHaveLength(REPLY_PEEK_CHARS + 1); // the ellipsis
    expect(line?.endsWith("…")).toBe(true);
  });

  test("a line at the budget is not marked", () => {
    const exact = "y".repeat(REPLY_PEEK_CHARS);
    expect(replyFirstLine([say(exact)])).toBe(exact);
  });
});

describe("replyLine — the line and the turn it came from", () => {
  test("names the newest assistant turn's own id beside its line", () => {
    const entries: TranscriptEntry[] = [
      { uuid: "u1", ts: "", role: "user", parts: [{ kind: "text", text: "go" }] },
      { uuid: "a1", ts: "", role: "assistant", parts: [{ kind: "text", text: "First." }] },
      { uuid: "a2", ts: "", role: "assistant", parts: [{ kind: "text", text: "Deployed, all green." }] },
    ];
    expect(replyLine(entries)).toEqual({ text: "Deployed, all green.", turn: "a2" });
    expect(replyFirstLine(entries)).toBe("Deployed, all green.");
    expect(replyLine([entries[0]!])).toBeNull();
  });
});

describe("memberReplyLine — a member's history answer, read through the crew link", () => {
  const turn = (uuid: string, role: string, text: string) => ({ uuid, ts: "", role, parts: [{ kind: "text", text }] });

  test("an available page gives the newest assistant turn's opening line", () => {
    const body = { paneId: "t1", available: true, entries: [turn("u1", "user", "run the tests"), turn("a1", "assistant", "All 114 tests pass\nDetails below.")], hasMore: false, total: 2, fileTruncated: false };
    expect(memberReplyLine(body)).toEqual({ text: "All 114 tests pass Details below.", turn: "a1" });
  });

  test("an unavailable page, a non-object and a page without entries are null", () => {
    expect(memberReplyLine({ paneId: "t1", available: false, reason: "no-session" })).toBeNull();
    expect(memberReplyLine(null)).toBeNull();
    expect(memberReplyLine("nope")).toBeNull();
    expect(memberReplyLine({ available: true })).toBeNull();
  });

  test("a malformed entry is skipped, not trusted", () => {
    const body = { available: true, entries: [turn("a1", "assistant", "Kept"), { role: "assistant", parts: "x" }, 7] };
    expect(memberReplyLine(body)).toEqual({ text: "Kept", turn: "a1" });
  });
});

describe("firstProseLine skips a Markdown table (FORK, 2026-12-02)", () => {
  test("a reply that opens with a table gives the first line after it, not its header row", () => {
    expect(firstProseLine("| 項目 | 結果 |\n|---|---|\n| a | b |\n\n推播現在會帶 claude 的第一句話。")).toBe("推播現在會帶 claude 的第一句話。");
  });

  test("a reply that is only a table still says something: its header row", () => {
    expect(firstProseLine("| 項目 | 結果 |\n|---|---|")).toBe("項目 | 結果");
  });
});

describe("splitHeadline — one-line title, wrapping body (FORK, 2026-12-02)", () => {
  test("the first clause up to a colon is the title, the rest is the body", () => {
    expect(splitHeadline("我修好了，也已經部署：以後「完成」的推播會帶出 claude 最後一則回覆的第一句話。")).toEqual({
      title: "我修好了，也已經部署",
      body: "以後「完成」的推播會帶出 claude 最後一則回覆的第一句話。",
    });
  });

  test("a sentence mark stays on the title", () => {
    expect(splitHeadline("改好了，也已經部署。之後完成的推播只剩 claude 回覆的第一句話。")).toEqual({
      title: "改好了，也已經部署。",
      body: "之後完成的推播只剩 claude 回覆的第一句話。",
    });
  });

  test("a short line is all title", () => {
    expect(splitHeadline("All 114 tests pass")).toEqual({ title: "All 114 tests pass", body: "" });
  });

  test("no mark: cut at the last comma inside the width; none at all: an ellipsis on both sides", () => {
    const comma = splitHeadline("因為 iPhone 推播的粗體標題只顯示一行，超過就截掉所以上一版整句放標題就被切了");
    expect(comma.title).toBe("因為 iPhone 推播的粗體標題只顯示一行");
    expect(comma.body).toBe("超過就截掉所以上一版整句放標題就被切了");
    const solid = splitHeadline("一".repeat(40));
    expect(solid.title).toBe(`${"一".repeat(HEADLINE_CHARS)}…`);
    expect(solid.body).toBe(`…${"一".repeat(40 - HEADLINE_CHARS)}`);
  });
});

describe("proseExcerpt — the opening lines, not only the first (FORK, 2026-12-02)", () => {
  test("lines join until the budget, skipping a table and a fence", () => {
    const text = "改好了。\n\n| a | b |\n|---|---|\n\n```\ncode\n```\n- 機器名稱拿掉了\n- from Meow 拿不掉";
    expect(proseExcerpt(text, 200)).toBe("改好了。 機器名稱拿掉了 from Meow 拿不掉");
  });

  test("it stops once the budget is reached", () => {
    expect(proseExcerpt("第一行\n第二行\n第三行", 6)).toBe("第一行 第二行");
  });
});
