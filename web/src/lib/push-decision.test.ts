import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, test } from "vitest";

import {
  ALL_CLEAR_TITLE,
  approveSpec,
  decidePush,
  enforcesUserVisible,
  honouredActions,
  hostSlot,
  localisedTitle,
  notificationPath,
  tagFor,
  pushOptions,
} from "@/lib/push-decision";
import { scopeSearch } from "@/lib/scope";

describe("decidePush", () => {
  test("a clear retracts the slot regardless of client visibility", () => {
    const expected = { kind: "clear", tag: "collie:herd", tags: ["collie:herd"] };
    expect(decidePush({ type: "clear", tag: "collie:herd" }, false)).toEqual(expected);
    expect(decidePush({ type: "clear", tag: "collie:herd" }, true)).toEqual(expected);
  });

  test("suppresses a show when a Collie tab is visible", () => {
    expect(decidePush({ title: "claude needs you", tag: "collie:herd" }, true)).toEqual({
      kind: "suppress",
    });
  });

  // A machine's sustained load is the one push no visible tab stands in for: the in-app status speaks
  // for panes, not machines. It shows whether or not a Collie tab is open, and carries the machine.
  test("a machine alert is shown even while a Collie tab is visible", () => {
    const payload = {
      type: "machine" as const,
      title: "laptop: CPU high",
      body: "94% for 5 min",
      tag: "collie:machine@laptop",
      renotify: true,
      data: { target: "machine", machine: "laptop" },
    };
    const shown = {
      kind: "show",
      title: "laptop: CPU high",
      body: "94% for 5 min",
      tag: "collie:machine@laptop",
      target: "machine",
      machine: "laptop",
      renotify: true,
    };
    expect(decidePush(payload, true)).toMatchObject(shown);
    expect(decidePush(payload, false)).toMatchObject(shown);
  });

  test("other typed pushes are still suppressed by a visible tab", () => {
    expect(decidePush({ type: "update", title: "update", tag: "collie:update" }, true)).toEqual({ kind: "suppress" });
  });

  test("shows with the bridge-provided tag, renotify, and deep-link paneId", () => {
    expect(
      decidePush(
        {
          title: "2 agents need you",
          body: "claude, codex",
          tag: "collie:herd",
          renotify: true,
          data: { paneId: "p1" },
        },
        false,
      ),
    ).toEqual({
      kind: "show",
      title: "2 agents need you",
      body: "claude, codex",
      tag: "collie:herd",
      paneId: "p1",
      renotify: true,
    });
  });

  test("falls back to a per-pane tag, default title, empty body, and renotify off", () => {
    expect(decidePush({ data: { paneId: "test" } }, false)).toEqual({
      kind: "show",
      title: "Collie",
      body: "",
      tag: "collie:test",
      paneId: "test",
      renotify: false,
    });
  });

  test("a push with no paneId and no tag shares the generic 'collie' slot", () => {
    expect(decidePush({ title: "hi" }, false)).toMatchObject({
      kind: "show",
      tag: "collie",
      paneId: undefined,
    });
  });

  test("carries a settings target through so the tap can route there", () => {
    expect(
      decidePush(
        {
          title: "Collie 0.12.0 available",
          body: "collie-ctl.sh update",
          data: { target: "settings" },
        },
        false,
      ),
    ).toMatchObject({
      kind: "show",
      title: "Collie 0.12.0 available",
      target: "settings",
      paneId: undefined,
    });
  });

  test("carries a peer's host through to the show decision, for the deep-link", () => {
    expect(
      decidePush(
        {
          title: "claude needs you",
          tag: "collie:herd@box2",
          data: { paneId: "w1:p1", host: "box2", session: "demo" },
        },
        false,
      ),
    ).toMatchObject({ kind: "show", tag: "collie:herd@box2", paneId: "w1:p1", host: "box2", session: "demo" });
  });

  test("a lead push carries no host — the pre-crew decision, unchanged", () => {
    const decision = decidePush({ title: "claude needs you", data: { paneId: "w1:p1" } }, false);
    // SAFETY: the case asserts a field the union's "show" arm does not declare — that ABSENCE is
    // the invariant (a lead push carries no host), so it has to be read off the value to be pinned.
    expect((decision as { host?: string }).host).toBeUndefined();
  });

  // The only new way to strand a notification forever: a retraction computing a different slot than
  // the render did leaves it on the lock screen with nothing left that can ever close it.
  test("a clear resolves the same host-qualified slot its render produced", () => {
    const data = { paneId: "w1:p1", host: "box2" };
    const shown = decidePush({ title: "claude needs you", data }, false);
    const cleared = decidePush({ type: "clear", data }, true);
    // SAFETY: `shown` is the "show" decision produced two lines above (the input carried a title,
    // not `type: "clear"`), and every show decision carries a `tag`.
    expect(cleared).toMatchObject({ kind: "clear", tag: (shown as { tag: string }).tag });
    expect(cleared).toEqual({ kind: "clear", tag: "collie@box2:w1:p1", tags: ["collie@box2:w1:p1"] });
    // …and the bridge-supplied tag still wins over the fallback, in both directions.
    expect(decidePush({ type: "clear", tag: "collie:herd@box2", data }, false)).toEqual({
      kind: "clear",
      tag: "collie:herd@box2",
      tags: ["collie:herd@box2"],
    });
  });

  test("an agent push carries no target (defaults to the pane deep-link path)", () => {
    const decision = decidePush({ title: "claude needs you", data: { paneId: "p1" } }, false);
    expect(decision).toMatchObject({ kind: "show", paneId: "p1" });
    // SAFETY: as above — the absence of `target` is what the case pins, so it must be read.
    expect((decision as { target?: string }).target).toBeUndefined();
  });
});

// Apple revokes a subscription after three pushes that show nothing, so on that push service the
// two silent outcomes above have to become visible ones. Every case here pins the SAME slot the
// silent path used, because the replacement is what closes the alert it retracts.
describe("decidePush under a user-visible-only push service", () => {
  test("a retraction becomes a quiet replacement in the same slot", () => {
    expect(decidePush({ type: "clear", tag: "collie:herd" }, false, true)).toEqual({
      kind: "show",
      title: ALL_CLEAR_TITLE,
      body: "",
      tag: "collie:herd",
      renotify: false,
    });
  });

  test("the replacement drops the paneId — a settled agent is not a tap target", () => {
    const decision = decidePush({ type: "clear", data: { paneId: "w1:p1" } }, false, true);
    expect(decision).toMatchObject({ kind: "show", tag: "collie:w1:p1" });
    // SAFETY: pinned by the assertion above — a show decision, whose `paneId` is what this reads.
    expect((decision as { paneId?: string }).paneId).toBeUndefined();
  });

  test("a retraction still routes to the host and session it came from", () => {
    expect(
      decidePush({ type: "clear", data: { host: "box2", session: "work" } }, false, true),
    ).toMatchObject({ kind: "show", tag: "collie@box2", host: "box2", session: "work" });
  });

  test("bridge-supplied copy wins over the built-in all-clear text", () => {
    expect(
      decidePush({ type: "clear", tag: "collie:herd", title: "All done", body: "3 handled" }, false, true),
    ).toMatchObject({ kind: "show", title: "All done", body: "3 handled" });
  });

  test("a visible tab no longer suppresses — it shows without re-alerting", () => {
    expect(
      decidePush({ title: "claude needs you", tag: "collie:herd", renotify: true }, true, true),
    ).toEqual({
      kind: "show",
      title: "claude needs you",
      body: "",
      tag: "collie:herd",
      renotify: false,
    });
  });

  test("with no visible tab the alert is unchanged — renotify still buzzes", () => {
    expect(
      decidePush({ title: "claude needs you", tag: "collie:herd", renotify: true }, false, true),
    ).toMatchObject({ kind: "show", renotify: true });
  });

  // The flag is opt-in: every existing deployment keeps the silent paths it was written against.
  test("omitting the flag leaves both silent outcomes exactly as they were", () => {
    expect(decidePush({ type: "clear", tag: "collie:herd" }, false)).toEqual({
      kind: "clear",
      tag: "collie:herd",
      tags: ["collie:herd"],
    });
    expect(decidePush({ title: "claude needs you" }, true)).toEqual({ kind: "suppress" });
  });
});

describe("enforcesUserVisible", () => {
  test("Apple's push service does", () => {
    expect(enforcesUserVisible("https://web.push.apple.com/QF1ax7…")).toBe(true);
    expect(enforcesUserVisible("https://push.apple.com/QF1ax7…")).toBe(true);
  });

  test("the push services that keep a silent-push budget do not", () => {
    expect(enforcesUserVisible("https://fcm.googleapis.com/fcm/send/abc")).toBe(false);
    expect(enforcesUserVisible("https://updates.push.services.mozilla.com/wpush/v2/abc")).toBe(false);
  });

  // Suffix matching on the HOSTNAME, never on the string: `push.apple.com.evil.test` is a different
  // host that a naive `includes()` would have handed Apple's stricter behaviour to.
  test("a lookalike host is not Apple", () => {
    expect(enforcesUserVisible("https://push.apple.com.evil.test/x")).toBe(false);
    expect(enforcesUserVisible("https://notpush.apple.com.other.test/x")).toBe(false);
  });

  // Fail SAFE, not fail quiet: an unreadable endpoint costs one extra notification, while guessing
  // "lenient" wrong costs the subscription — silently, and permanently.
  test("an absent or unparseable endpoint is treated as strict", () => {
    expect(enforcesUserVisible(undefined)).toBe(true);
    expect(enforcesUserVisible(null)).toBe(true);
    expect(enforcesUserVisible("")).toBe(true);
    expect(enforcesUserVisible("not a url")).toBe(true);
  });
});

describe("localisedTitle — the headline in this device's language (ADR 0074)", () => {
  const korean = { "agent.blocked": "{agent} 입력 대기", "herd.done": "에이전트 {count}개 작업 완료" };

  test("a known code with a stored template is filled from the push's own detail", () => {
    const push = { title: "claude needs you", titleCode: "agent.blocked", titleDetail: { agent: "claude" } };
    expect(localisedTitle(push, korean)).toBe("claude 입력 대기");
    expect(decidePush(push, false, false, korean)).toMatchObject({ kind: "show", title: "claude 입력 대기" });
  });

  test("a number fills its slot as written", () => {
    const push = { title: "3 agents done", titleCode: "herd.done", titleDetail: { count: 3 } };
    expect(decidePush(push, false, false, korean)).toMatchObject({ title: "에이전트 3개 작업 완료" });
  });

  test("every miss falls through to the bridge's English, never to a key or a blank", () => {
    // No code: an older bridge, or a title the operator typed with `collie push-test`.
    expect(decidePush({ title: "hello" }, false, false, korean)).toMatchObject({ title: "hello" });
    // A code a newer bridge invented, which this build cannot know.
    const newer = { title: "claude is thinking", titleCode: "agent.thinking", titleDetail: { agent: "claude" } };
    expect(decidePush(newer, false, false, korean)).toMatchObject({ title: "claude is thinking" });
    // A known code the stored table has no template for (the page has not run since install).
    const unstored = { title: "claude is done", titleCode: "agent.done", titleDetail: { agent: "claude" } };
    expect(decidePush(unstored, false, false, korean)).toMatchObject({ title: "claude is done" });
    // No table at all: the call every existing caller makes.
    expect(decidePush(unstored, false)).toMatchObject({ title: "claude is done" });
  });

  // FORK: Apple's must-show path and the title table compose — the catalogue still names the alert
  // when the platform forces a visible notification over an open tab.
  test("a forced show over a visible tab is still in this device's language", () => {
    const push = { title: "claude needs you", titleCode: "agent.blocked", titleDetail: { agent: "claude" } };
    expect(decidePush(push, true, true, korean)).toMatchObject({ kind: "show", title: "claude 입력 대기", renotify: false });
  });

  test("a retraction is untouched by a table", () => {
    expect(decidePush({ type: "clear", tag: "collie:herd" }, false, false, korean)).toEqual({
      kind: "clear",
      tag: "collie:herd",
      tags: ["collie:herd"],
    });
  });
});

describe("tagFor", () => {
  test("per-pane vs generic slot", () => {
    expect(tagFor("p1")).toBe("collie:p1");
    expect(tagFor(undefined)).toBe("collie");
  });

  // Two machines' identical pane ids must not coalesce into one slot, where a peer's alert would
  // silently replace the lead's.
  test("a peer's fallback slot is host-qualified; the lead's is untouched", () => {
    expect(tagFor("p1", "box2")).toBe("collie@box2:p1");
    expect(tagFor(undefined, "box2")).toBe("collie@box2");
    expect(tagFor("p1", undefined)).toBe("collie:p1");
    expect(tagFor("p1", "box2")).not.toBe(tagFor("p1", "box3"));
  });
});

// The frontend half of bridge/crew/tags.ts. The bridge writes the tag on a render and this file
// re-derives it on a fallback and on a retraction, so the two derivations must agree by
// construction, not by two string templates that happen to match today.
describe("hostSlot", () => {
  test("reproduces the bridge's crew herd slots exactly", () => {
    expect(hostSlot("collie:herd")).toBe("collie:herd"); // the lead's own — must never move
    expect(hostSlot("collie:herd", "laptop")).toBe("collie:herd@laptop");
    expect(`${hostSlot("collie:herd", "laptop")}:demo`).toBe("collie:herd@laptop:demo");
  });

  // The injectivity argument from bridge/crew/tags.ts, as a test: a member id can hold neither `@`
  // nor `:`, so the character after the base discriminates a peer's slot from a local session's.
  test("a local session cleverly named like a host cannot collide with that host's slot", () => {
    expect(`${hostSlot("collie:herd")}:@laptop`).not.toBe(hostSlot("collie:herd", "laptop"));
  });
});

describe("notificationPath — where a tap lands", () => {
  test("a peer's pane deep-links to that machine, in the canonical param order", () => {
    expect(notificationPath({ paneId: "w1:p1", host: "box2", session: "demo" })).toBe(
      "/pane/w1%3Ap1?h=box2&s=demo",
    );
    expect(notificationPath({ paneId: "w1:p1", host: "box2" })).toBe("/pane/w1%3Ap1?h=box2");
  });

  // The whole backward-compatibility story in one assertion: nothing about a lead-only crew changed.
  test("the lead emits today's bytes — no host param anywhere", () => {
    expect(notificationPath({ paneId: "w1:p1" })).toBe("/pane/w1%3Ap1");
    expect(notificationPath({ paneId: "w1:p1", session: "demo" })).toBe("/pane/w1%3Ap1?s=demo");
    expect(notificationPath({})).toBe("/");
    expect(notificationPath({ paneId: "test" })).toBe("/"); // the push-test payload
  });

  // The update push opens the UPDATES page, not Settings — that is where the check, the card, the
  // peers and the one button live (M16/01). Unscoped on purpose: an update is about the machine
  // the phone is talking to, and `host` must not send the tap somewhere else.
  // A machine alert (ADR 0084) opens that machine's page, keyed by the crew member id in `host`.
  test("a machine alert opens that machine, not a pane", () => {
    expect(notificationPath({ target: "machine", machine: "laptop" })).toBe("/machines/laptop");
    expect(notificationPath({ target: "machine", machine: "local" })).toBe("/machines/local");
    expect(notificationPath({ target: "machine", machine: "a b/c" })).toBe("/machines/a%20b%2Fc");
    expect(notificationPath({ target: "machine" })).toBe("/machines");
  });

  // `host` names where a PANE lives. A machine alert carries `machine`, and a stray `host` must not
  // pick the page: it would send the tap to the wrong machine, or to a page for a pane's host.
  test("a machine alert reads data.machine and never data.host", () => {
    expect(notificationPath({ target: "machine", machine: "laptop", host: "box2" })).toBe("/machines/laptop");
    expect(notificationPath({ target: "machine", host: "box2" })).toBe("/machines");
  });

  // An ask marked `now` (bridge/hill/push.ts) opens Asks at its card, unscoped: Asks is the lead's.
  test("an ask push opens Asks at its card; an id of another shape opens Asks", () => {
    expect(notificationPath({ target: "hill", decision: "ak_aaaaaaaaaaaa", host: "box2" })).toBe("/asks#ak_aaaaaaaaaaaa");
    expect(notificationPath({ target: "hill", decision: "../settings" })).toBe("/asks");
    expect(notificationPath({ target: "hill" })).toBe("/asks");
  });

  test("a Decision push is shown with its id, and a visible tab stands in for it as for an agent", () => {
    const payload = { title: "Ship 1.28.1 now?", body: "It moves the pill.", tag: "collie:hill:ak_aaaaaaaaaaaa", data: { target: "hill", decision: "ak_aaaaaaaaaaaa" } };
    expect(decidePush(payload, false)).toMatchObject({ kind: "show", title: "Ship 1.28.1 now?", tag: "collie:hill:ak_aaaaaaaaaaaa", target: "hill", decision: "ak_aaaaaaaaaaaa" });
    expect(decidePush(payload, true)).toEqual({ kind: "suppress" });
  });

  test("update push opens updates, unscoped", () => {
    expect(notificationPath({ target: "settings", host: "box2" })).toBe("/settings/updates");
  });

  // The WIRE value stays `"settings"` while the destination moves. An old cached service worker
  // holds its own copy of this function and lands on `/settings`, one row from the page it wanted;
  // renaming the field would have sent it to `/` instead.
  test("the wire spelling is unchanged, so an old SW degrades one row away", () => {
    expect(notificationPath({ target: "settings" })).toBe("/settings/updates");
    expect(notificationPath({ target: "updates" })).toBe("/");
  });

  // sw.ts compares the URL it builds against an open client's URL (`client.url !== url`) and
  // navigates when they differ. A differently-ordered but semantically identical query would make
  // every tap on an already-open pane re-navigate it, so the SW must not have its own builder — this
  // pins that the query half IS scopeSearch's output.
  test("the query is lib/scope's, byte for byte — no second builder in the SW", () => {
    for (const scope of [
      {},
      { session: "demo" },
      { host: "box2" },
      { host: "box2", session: "demo" },
      { host: "a b", session: "c&d" },
    ]) {
      expect(notificationPath({ paneId: "w1:p1", ...scope })).toBe(
        `/pane/w1%3Ap1${scopeSearch(scope)}`,
      );
    }
  });
});

describe("decidePush — Yes/No buttons", () => {
  const yesNo = [
    { action: "yes", title: "Yes" },
    { action: "no", title: "No" },
  ];
  const approve = { yes: ["1"], no: ["3"], region: "Do you want to proceed?\n❯ 1. Yes\n  3. No" };

  test("carries the bridge's Yes/No, their binding and the pane's agent through to the show decision", () => {
    expect(
      decidePush(
        {
          title: "claude needs you",
          tag: "collie:herd",
          actions: yesNo,
          data: { paneId: "p1", agent: "claude", approve },
        },
        false,
      ),
    ).toMatchObject({ kind: "show", paneId: "p1", agent: "claude", actions: yesNo, approve });
  });

  test("buttons without a binding, or a binding without buttons, show neither", () => {
    const unbound = decidePush({ title: "t", tag: "collie:herd", actions: yesNo, data: { paneId: "p1" } }, false);
    expect("actions" in unbound).toBe(false);
    expect("approve" in unbound).toBe(false);
    const buttonless = decidePush({ title: "t", tag: "collie:herd", data: { paneId: "p1", approve } }, false);
    expect("actions" in buttonless).toBe(false);
    expect("approve" in buttonless).toBe(false);
    // A half binding is no binding.
    expect(approveSpec({ yes: [], no: ["3"], region: "x" })).toBeUndefined();
    expect(approveSpec({ yes: ["1"], no: ["3"], region: "" })).toBeUndefined();
    expect(approveSpec(approve)).toEqual(approve);
  });

  test("an agent push without buttons, or without a pane, shows exactly as before", () => {
    const plain = decidePush({ title: "t", tag: "collie:herd", data: { paneId: "p1" } }, false);
    expect("actions" in plain).toBe(false);
    expect("agent" in plain).toBe(false);
    const noPane = decidePush({ title: "3 agents need you", tag: "collie:herd", actions: yesNo, data: { approve } }, false);
    expect("actions" in noPane).toBe(false);
  });

  test("buttons the handler cannot honour are dropped whole, never partially", () => {
    expect(honouredActions([{ action: "yes", title: "Yes" }, { action: "later", title: "Later" }], "p1")).toBeUndefined();
    expect(honouredActions([...yesNo, { action: "no", title: "Nope" }], "p1")).toBeUndefined();
    expect(honouredActions([], "p1")).toBeUndefined();
    expect(honouredActions(yesNo, undefined)).toBeUndefined();
    expect(honouredActions([{ action: "yes", title: "Yes" }], "p1")).toEqual([{ action: "yes", title: "Yes" }]);
  });

  test("a retraction never carries buttons — there is nothing left to answer", () => {
    const quiet = decidePush(
      { type: "clear", tag: "collie:herd", actions: yesNo, data: { paneId: "p1", approve } },
      false,
      true,
    );
    expect(quiet.kind).toBe("show");
    expect("actions" in quiet).toBe(false);
  });
});

// FORK: the app icon's badge rides through every decision that can carry one, and is absent —
// never zero — when the payload had none, so the worker leaves the dot alone.
describe("decidePush — badge", () => {
  test("passes the count through on a show, a quiet replacement and a clear; omits it when absent", () => {
    expect(decidePush({ title: "x", badge: 3 }, false)).toMatchObject({ kind: "show", badge: 3 });
    expect("badge" in decidePush({ title: "x" }, false)).toBe(false);
    expect(decidePush({ type: "clear", badge: 0 }, false)).toEqual({ kind: "clear", tag: "collie", tags: ["collie"], badge: 0 });
    expect(decidePush({ type: "clear" }, false)).toEqual({ kind: "clear", tag: "collie", tags: ["collie"] });
    expect(decidePush({ type: "clear", badge: 0 }, false, true)).toMatchObject({ kind: "show", badge: 0 });
  });
});

// ONE CLEAR PER BURST (bridge/push.ts, rule 3): the bridge names a burst's slots in `tags`, with the
// first also in `tag`, so the clear an older worker reads closes that one and this one closes all.
describe("decidePush — a clear that names several slots", () => {
  test("closes every slot it names, `tag` first, each once", () => {
    const tags = ["collie:herd:w1:p1", "collie:herd:w2:p1", "collie:herd@box2:w1:p1"];
    expect(decidePush({ type: "clear", tag: tags[0], tags: [...tags, tags[1]!] }, true)).toEqual({
      kind: "clear",
      tag: tags[0],
      tags,
    });
  });

  test("ignores anything in `tags` that is not a slot name", () => {
    expect(decidePush({ type: "clear", tag: "collie:herd", tags: [1, null, { a: 1 }, "collie:herd:x"] }, false)).toEqual({
      kind: "clear",
      tag: "collie:herd",
      tags: ["collie:herd", "collie:herd:x"],
    });
    expect(decidePush({ type: "clear", tag: "collie:herd", tags: "collie:herd:x" }, false)).toEqual({
      kind: "clear",
      tag: "collie:herd",
      tags: ["collie:herd"],
    });
  });

  test("a render carrying `tags` is still one render on its own slot", () => {
    expect(decidePush({ title: "t", tag: "collie:herd:a", tags: ["collie:herd:b"] }, false)).toMatchObject({
      kind: "show",
      tag: "collie:herd:a",
    });
  });

  // FORK (iOS): a device that must show something gets the burst as ONE quiet replacement on the
  // first slot, and the worker closes the rest after it is up — never a silent push.
  test("on a must-show device a several-slot clear replaces the first slot and closes the rest", () => {
    const tags = ["collie:herd:w1:p1", "collie:herd:w2:p1"];
    const shown = decidePush({ type: "clear", tag: tags[0], tags }, false, true);
    expect(shown).toMatchObject({ kind: "show", tag: tags[0], title: ALL_CLEAR_TITLE, renotify: false, close: [tags[1]] });
    // One slot: the replacement exactly as before, with no `close`.
    expect("close" in decidePush({ type: "clear", tag: tags[0] }, false, true)).toBe(false);
  });
});

// The bridge skips a clear once a phone's daily budget of silent pushes is spent (bridge/push.ts, rule
// 4), and counts on the slot's next render to replace the notification the clear would have closed.
// That holds because a render and a clear of one slot resolve the same tag here, and the worker shows
// a render on that tag, which replaces the notification already on it (Notifications API, `tag`).
describe("decidePush — a render replaces what a skipped clear left", () => {
  test("a render lands on the very slot its clear names, for a pane on this machine, a session and a member", () => {
    for (const tag of ["collie:herd:w1:p1", "collie:herd:work:w1:p1", "collie:herd@laptop:w1:p1", "collie:herd"]) {
      const clear = decidePush({ type: "clear", tag }, false);
      const render = decidePush({ title: "claude needs you", tag, renotify: true, data: { paneId: "w1:p1" } }, false);
      expect(clear).toMatchObject({ kind: "clear", tag });
      expect(render).toMatchObject({ kind: "show", tag });
    }
  });

  test("the worker shows a render on the decided tag, so it replaces the notification on that slot", () => {
    // The tag rides `pushOptions` (tested below), and the worker shows exactly what it builds.
    const sw = readFileSync(resolve(import.meta.dirname, "../sw.ts"), "utf8");
    expect(sw).toContain("await self.registration.showNotification(pushWordsOf(decision).title, pushOptions(decision, { icon: ICON, badge: BADGE }, look?.picture ?? null));");
    expect(pushOptions({ kind: "show", title: "t", body: "", tag: "collie:herd:w1:p1", renotify: true }, { icon: "i", badge: "b" }, null).tag).toBe("collie:herd:w1:p1");
  });
});

// THE PUSH'S PICTURE (issue 811, ADR 0160): the service worker puts the page's square copy of the pane's
// project picture in the icon, sets no `image`, and keeps Collie's badge. With none, the icon is the mark.
describe("pushOptions", () => {
  const show = { kind: "show" as const, title: "Done", body: "Claude finished", tag: "collie:w1:p1", paneId: "w1:p1", host: "laptop", renotify: true };
  const art = { icon: "/notification-icon-192x192.png", badge: "/badge-96x96.png" };

  test("a found picture is the icon, the badge stays Collie's, and no `image` is set", () => {
    const options = pushOptions(show, art, "data:image/png;base64,AAAA");
    expect([options.icon, options.badge]).toEqual(["data:image/png;base64,AAAA", art.badge]);
    expect("image" in options).toBe(false);
    expect(options.data).toEqual({ paneId: "w1:p1", session: undefined, host: "laptop", target: undefined, machine: undefined, decision: undefined });
    expect([options.tag, options.renotify, options.body]).toEqual(["collie:w1:p1", true, "Claude finished"]);
  });

  test("with no picture the icon is the Collie mark, and still no `image`", () => {
    const options = pushOptions(show, art, null);
    expect([options.icon, options.badge]).toEqual([art.icon, art.badge]);
    expect("image" in options).toBe(false);
  });

  test("the service worker keeps the verdict of a push about a pane, with its own build, after it shows it", () => {
    const sw = readFileSync(resolve(import.meta.dirname, "../sw.ts"), "utf8");
    const shown = sw.indexOf("await self.registration.showNotification(pushWordsOf(decision).title, pushOptions(");
    const kept = sw.indexOf("await keepPushPictureTrace(self.caches, self.location.origin, MOUNT, { verdict: look.verdict, machine, at: Date.now(), workerBuild: BUILD.id });");
    expect(shown).toBeGreaterThan(0);
    expect(kept).toBeGreaterThan(shown);
    expect(sw).toContain('const machine = decision.host === undefined || decision.host === "" ? "lead" : "member";');
  });

  test("the service worker shows a push with these options and the picture it found", () => {
    const sw = readFileSync(resolve(import.meta.dirname, "../sw.ts"), "utf8");
    expect(sw).toContain("await self.registration.showNotification(pushWordsOf(decision).title, pushOptions(decision, { icon: ICON, badge: BADGE }, look?.picture ?? null));");
  });
});
