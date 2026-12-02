import { describe, expect, test } from "bun:test";

import { BODY_COLUMNS, columns, firstProseLine, memberReplyLine, proseExcerpt, splitHeadline, TITLE_COLUMNS, replyFirstLine, replyLine, REPLY_PEEK_CHARS } from "./reply-peek.ts";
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

  // FORK (2026-12-02): no clamp and no ellipsis here. splitHeadline measures what the phone shows and
  // keeps whole sentences; an ellipsis here would be the "…" Simcoe asked to be rid of.
  test("FORK: the excerpt is never cut with an ellipsis", () => {
    const line = replyFirstLine([say("x".repeat(400))]);
    expect(line).toBe("x".repeat(400));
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

describe("splitHeadline — measured, whole sentences, no ellipsis (FORK, 2026-12-02)", () => {
  // The reply Simcoe photographed: iOS cut the title and the body, each with its own "…".
  const photographed =
    "只有一行，是因為 iPhone 推播的粗體標題只畫一行，多出來的字會被截掉。上一版把整句都放在標題，所以被切了。\n\n現在改成拆開放，已經部署\n\n以上一則回覆為例，會變成";

  test("the title is the clauses of the first sentence that fit; the body is the rest of that paragraph", () => {
    const { title, body } = splitHeadline(photographed);
    expect(title).toBe("只有一行");
    expect(body).toBe("是因為 iPhone 推播的粗體標題只畫一行，多出來的字會被截掉。上一版把整句都放在標題，所以被切了。");
  });

  test("neither part is wider than its budget, and neither carries an ellipsis", () => {
    const long = `${"這是一個很長的句子，".repeat(12)}結束。第二句也很長，${"還有更多內容，".repeat(10)}完。`;
    for (const text of [photographed, long, "一".repeat(200), "word ".repeat(80)]) {
      const { title, body } = splitHeadline(text);
      expect(columns(title)).toBeLessThanOrEqual(TITLE_COLUMNS);
      expect(columns(body)).toBeLessThanOrEqual(BODY_COLUMNS);
      expect(title + body).not.toContain("…");
    }
  });

  test("a sentence that does not fit the body is left out, not cut", () => {
    const text = `我修好了。${"甲".repeat(30)}。${"乙".repeat(50)}。`;
    expect(splitHeadline(text)).toEqual({ title: "我修好了。", body: `${"甲".repeat(30)}。` });
  });

  test("a short first paragraph lends the body the next paragraph's opening", () => {
    expect(splitHeadline("改好了，也已經部署。\n\n機器名稱已經拿掉。from Meow 拿不掉。")).toEqual({
      title: "改好了，也已經部署。",
      body: "機器名稱已經拿掉。from Meow 拿不掉。",
    });
  });

  test("a title never ends on a comma or a colon", () => {
    expect(splitHeadline("我修好了，也已經部署：以後「完成」的推播會帶出 claude 最後一則回覆的第一句話。").title).toBe("我修好了，也已經部署");
  });
});

describe("proseExcerpt — paragraphs kept, tables, fences and lead-ins dropped (FORK, 2026-12-02)", () => {
  test("a lead-in ending in a colon goes with the table it introduces", () => {
    const text = "改好了。\n\n以上一則為例，會變成：\n| a | b |\n|---|---|\n\n```\ncode\n```\n- 機器名稱拿掉了";
    expect(proseExcerpt(text, 600)).toBe("改好了。\n\n機器名稱拿掉了");
  });
});

describe("splitHeadline — a half-width mark inside a word is not a pause (FORK, 2026-12-02)", () => {
  test("a time, a number and a ratio stay whole", () => {
    expect(splitHeadline("Codex 16:06 用完額度後停下，研究已經全部推上 origin，本機和 origin 現在一致。")).toEqual({
      title: "Codex 16:06 用完額度後停下",
      body: "研究已經全部推上 origin，本機和 origin 現在一致。",
    });
    expect(splitHeadline("共 12,345 筆資料全部比對完成，沒有任何差異也沒有遺漏，報告已經寫好。").title).toBe("共 12,345 筆資料全部比對完成");
  });

  test("a half-width colon followed by a space still ends a clause", () => {
    expect(splitHeadline("Done: all 114 tests pass and the build is green again after the fix").title).toBe("Done");
  });
});
