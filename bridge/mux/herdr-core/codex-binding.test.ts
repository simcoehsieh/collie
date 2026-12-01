import { describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CodexTranscriptSource } from "../../journal/codex.ts";
import { withSpaceFilter } from "../../space-filter-mux.ts";
import { StateEngine } from "../../state-engine.ts";
import { toPaneWire } from "../../types.ts";
import { HerdrCoreMux } from "./adapter.ts";
import { codexFooterId, codexPaneTitleHash, nativeCodexTitle, verifiedCodexRef } from "./codex-binding.ts";
import { FakeHcCore } from "./fake-core.ts";

const id = "019f4665-7df0-7540-a64f-7068335f2101";
const sibling = "019f4665-7df0-7540-a64f-7068335f2102";
const subject = "Review the schedule | collie";
const labels = {
  "collie.codex.session": id, "collie.codex.pid": "411",
  "collie.codex.started": "1200", "collie.codex.title": codexPaneTitleHash(subject)!,
};
const ref = { kind: "id", value: id } as const;

describe("native Codex foreground binding", () => {
  test("the live spinner does not change the complete title fingerprint; missing or generic subjects fail closed", () => {
    expect(codexPaneTitleHash("⠹ " + subject)).toBe(codexPaneTitleHash(subject));
    expect(codexPaneTitleHash("⠼ " + subject)).toBe(codexPaneTitleHash(subject));
    expect(codexPaneTitleHash("New chat | collie")).toBeNull();
    expect(codexPaneTitleHash("⠼")).toBeNull();
    expect(codexPaneTitleHash("Another review | collie")).not.toBe(codexPaneTitleHash(subject));
  });

  test("only a visible pinned foreground gets a wire history, and the next snapshot drops a switched thread", async () => {
    const box = await mkdtemp(join(tmpdir(), "collie-core-foreground-"));
    try {
      const path = join(box, "rollout.jsonl");
      await writeFile(path, JSON.stringify({ type: "session_meta", payload: { id, cwd: box } }) + "\n");
      const source = { resolve: async () => path };
      const fake = new FakeHcCore();
      const core = new HerdrCoreMux(fake, "/home/dev");
      const foreground = { name: "codex", pid: 411, cwd: box, argv: ["codex", "resume", id] };
      const base = { foreground, title: "⠹ " + subject };
      const shown = { ...labels, "herdr.space": "spcollie", "herdr.tab": "tbagents" };
      const bound = fake.add({ ...base, labels: shown });
      const unbound = fake.add({ ...base, labels: { "herdr.space": "spcollie", "herdr.tab": "tbagents", "revive.session": id } });
      const oldProcess = fake.add({ ...base, labels: { ...shown, "collie.codex.pid": "412" } });
      const hidden = fake.add({ ...base, labels: { ...labels, "herdr.space": "private" } });
      const requested = new Set<string>();
      const engine = new StateEngine(withSpaceFilter(core, new Set(["collie"])), 1500, { sessionFor: (pane) => {
        requested.add(pane.paneId);
        return core.codexSession(pane, source, { startTimeOf: async () => 1200 });
      } });
      const wire = (paneId: string) => {
        const pane = engine.current().agents.find((p) => p.paneId === paneId);
        return pane && toPaneWire(pane, () => true);
      };
      await engine["poll"]();
      expect(requested.has(bound)).toBe(true);
      expect(requested.has(hidden)).toBe(false);
      expect(wire(bound)?.hasSession).toBe(true);
      expect(JSON.stringify(wire(bound))).not.toContain(id);
      expect(wire(unbound)?.hasSession).toBeUndefined();
      expect(wire(oldProcess)?.hasSession).toBeUndefined();
      await fake.setProgramTitle(bound, "⠼ " + subject);
      await engine["poll"]();
      expect(wire(bound)?.hasSession).toBe(true);
      await fake.setProgramTitle(bound, "Another thread | collie");
      await engine["poll"]();
      expect(wire(bound)?.hasSession).toBeUndefined();
      await fake.setProgramTitle(bound, "");
      await engine["poll"]();
      expect(wire(bound)?.hasSession).toBeUndefined();

      // An in-process switch to a native title outranks the previous pin, and an incomplete footer
      // must not fall back to that old ref. The machine-only title suffix stays out of the caption.
      const prefix = sibling.slice(0, 29);
      await fake.setProgramTitle(bound, subject + " | " + prefix + "...");
      fake.setScreen(bound, ["› Ask Codex", "", "  model · " + sibling + " · Main [default]"]);
      await writeFile(path, JSON.stringify({ type: "session_meta", payload: { id: sibling, cwd: box } }) + "\n");
      await engine["poll"]();
      expect(engine.current().agents.find((p) => p.paneId === bound)?.agentSession).toEqual({ kind: "id", value: sibling });
      expect(JSON.stringify(wire(bound))).not.toContain(prefix);
      fake.setScreen(bound, ["› Ask Codex", "  model · cropped"]);
      await engine["poll"]();
      expect(wire(bound)?.hasSession).toBeUndefined();
    } finally {
      await rm(box, { recursive: true, force: true });
    }
  });

  test("only native status at the bottom of the composer corroborates the shortened title", () => {
    const prefix = id.slice(0, 29);
    expect(nativeCodexTitle(subject + " | " + prefix + "...")).toEqual({ title: subject, prefix });
    expect(nativeCodexTitle(subject + " | " + id)).toBeNull();
    expect(codexFooterId("› Ask Codex\n\n  model · " + id + " · Main [default]\n  ? for shortcuts", prefix)).toBe(id);
    expect(codexFooterId("› Ask Codex\n  " + id, prefix)).toBe(id);
    expect(codexFooterId("› Ask Codex\n  model · " + id + "\n  ← for agents · ? for shortcuts      ⚠ settings warning", prefix)).toBe(id);
    expect(codexFooterId("› Ask Codex\n  " + id, "different")).toBeNull();
    expect(codexFooterId("message: " + id + "\n› Ask Codex\n  model", prefix)).toBeNull();
    expect(codexFooterId("plain text\n  " + id, prefix)).toBeNull();
  });

  test("requires live process start, exact rollout metadata and a matching cwd under configured roots", async () => {
    const box = await mkdtemp(join(tmpdir(), "collie-codex-pin-"));
    try {
      const cwd = join(box, "work");
      const other = join(box, "sibling");
      const root = join(box, "sessions");
      const day = join(root, "2026", "11", "01");
      await Promise.all([mkdir(day, { recursive: true }), mkdir(cwd), mkdir(other)]);
      const filename = "rollout-2026-11-01T10-00-00-" + id + ".jsonl";
      const path = join(day, filename);
      const meta = (thread: string, where: string) => JSON.stringify({ type: "session_meta", payload: { id: thread, cwd: where } }) + "\n";
      const pin = { ref, pid: 411, started: 1200, cwd };
      const source = new CodexTranscriptSource(root);
      let started = 1200;
      const liveness = { startTimeOf: async () => started };
      const read = () => verifiedCodexRef(pin, source, liveness);
      expect(await read()).toBeNull();
      await writeFile(path, meta(id, cwd));
      expect(await read()).toEqual(ref);
      started++;
      expect(await read()).toBeNull();
      started--;
      await writeFile(path, meta(sibling, cwd));
      expect(await read()).toBeNull();
      await writeFile(path, meta(id, other));
      expect(await read()).toBeNull();
      await rm(path);
      const outside = join(box, filename);
      await writeFile(outside, meta(id, cwd));
      await symlink(outside, path);
      expect(await read()).toBeNull();
    } finally {
      await rm(box, { recursive: true, force: true });
    }
  });
});
