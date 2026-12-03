import { afterAll, describe, expect, test } from "bun:test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { cmdPushForget } from "../cli/push.ts";
import { capture, context } from "../cli/fakes.ts";
import { EXIT } from "../cli/io.ts";
import { loadConfig } from "./config.ts";
import { Push, type PushSender, type PushSubscription } from "./push.ts";

// FORK (security fix 2026-11-27). Two findings of security-audit run-4 about who still receives pushes:
//   collie:push:cli-forget-not-observed-by-active-store — `collie push forget` (another process) did not
//     reach the running bridge, which kept sending to the row and wrote it back on its next save;
//   collie:push:pairing-revocation-does-not-retire-subscription — a revoked, expired or replaced device
//     kept receiving new notification content.

const dirs: string[] = [];
afterAll(async () => {
  await Promise.all(dirs.map((d) => rm(d, { recursive: true, force: true })));
});

async function tempCfg() {
  const stateDir = await mkdtemp(join(tmpdir(), "collie-push-xproc-"));
  dirs.push(stateDir);
  return { ...loadConfig(), stateDir };
}

const sub = (endpoint: string): PushSubscription => ({ endpoint, keys: { p256dh: "p", auth: "a" } });

/** A bridge-side Push that records where each send went; `gone410` answers 410 (a dead endpoint). */
function bridge(cfg: ReturnType<typeof loadConfig>, gone410: string | null = null) {
  const sent: string[] = [];
  const sender: PushSender = (s) => {
    sent.push(s.endpoint);
    return s.endpoint === gone410 ? Promise.reject(Object.assign(new Error("gone"), { statusCode: 410 })) : Promise.resolve();
  };
  const push = new Push(cfg, sender);
  // Enabled without the VAPID handshake, as push.test.ts does.
  push["_enabled"] = true;
  return { push, sent };
}

async function fileEndpoints(dir: string): Promise<string[]> {
  // SAFETY: Push writes this file as its whole subscription list.
  return (JSON.parse(await readFile(join(dir, "push-subscriptions.json"), "utf8")) as PushSubscription[]).map((s) => s.endpoint);
}

/** The real `collie push forget`, as another process runs it, against this state dir. */
async function cliForget(stateDir: string, match: string): Promise<number> {
  const before = process.env.COLLIE_STATE_DIR;
  try {
    return await cmdPushForget({ ctx: context({ COLLIE_STATE_DIR: stateDir }), io: capture() }, [match]);
  } finally {
    if (before === undefined) delete process.env.COLLIE_STATE_DIR;
    else process.env.COLLIE_STATE_DIR = before;
  }
}

describe("`collie push forget` reaches the running bridge", () => {
  test("the bridge stops sending to a forgotten row, and its next save does not write it back", async () => {
    const cfg = await tempCfg();
    const { push, sent } = bridge(cfg, "https://gone-410.invalid/x");
    await push.addSubscription(sub("https://forget-me.invalid/x"));
    await push.addSubscription(sub("https://gone-410.invalid/x"));
    await push.addSubscription(sub("https://keep.invalid/x"));

    expect(await cliForget(cfg.stateDir, "forget-me")).toBe(EXIT.OK);
    expect(await fileEndpoints(cfg.stateDir)).not.toContain("https://forget-me.invalid/x");

    // One render: the 410 prunes and saves, which is where the stale map used to write the row back.
    await push.notify("hi", "there");
    expect(sent).not.toContain("https://forget-me.invalid/x");
    expect(sent).toContain("https://keep.invalid/x");
    expect(await fileEndpoints(cfg.stateDir)).toEqual(["https://keep.invalid/x"]);

    // A subscribe saves too.
    await push.addSubscription(sub("https://new.invalid/x"));
    expect((await fileEndpoints(cfg.stateDir)).toSorted()).toEqual(["https://keep.invalid/x", "https://new.invalid/x"]);
  });
});

describe("a device's pairing ending retires its push subscriptions", () => {
  test("revoked or replaced: forgetDevice drops that device's rows and only those", async () => {
    const cfg = await tempCfg();
    const { push, sent } = bridge(cfg);
    await push.addSubscription(sub("https://lost.invalid/x"), { device: "lost" });
    await push.addSubscription(sub("https://keep.invalid/x"), { device: "keep" });
    await push.addSubscription(sub("https://nolabel.invalid/x"));

    expect(await push.forgetDevice("lost")).toBe(1);
    await push.notify("hi", "there");
    expect(sent.toSorted()).toEqual(["https://keep.invalid/x", "https://nolabel.invalid/x"]);
    expect((await fileEndpoints(cfg.stateDir)).toSorted()).toEqual(["https://keep.invalid/x", "https://nolabel.invalid/x"]);
  });

  test("expired, with no event: the next send skips and drops the rows of a device the registry no longer admits", async () => {
    const cfg = await tempCfg();
    const { push, sent } = bridge(cfg);
    await push.addSubscription(sub("https://exp.invalid/x"), { device: "exp" });
    await push.addSubscription(sub("https://keep.invalid/x"), { device: "keep" });
    push.setDeviceCheck((label) => label === "exp");

    await push.notify("hi", "there");
    expect(sent).toEqual(["https://keep.invalid/x"]);
    await Bun.sleep(20);
    expect(await fileEndpoints(cfg.stateDir)).toEqual(["https://keep.invalid/x"]);
  });

  test("two Access browsers for one account can have different session expiries", async () => {
    const cfg = { ...(await tempCfg()), accessTeam: "team", accessAud: ["aud"], deviceAllowlist: [] };
    const { push, sent } = bridge(cfg);
    const device = "Cloudflare Access · reader@example.com";
    const accessUser = "reader@example.com";
    await push.addSubscription(sub("https://old.invalid/x"), { device, accessUser, accessExpiresAt: Date.now() - 1 });
    await push.addSubscription(sub("https://active.invalid/x"), { device, accessUser, accessExpiresAt: Date.now() + 60_000 });
    push.setDeviceCheck(() => false);
    await push.notify("hi", "there");
    expect(sent).toEqual(["https://active.invalid/x"]);
  });

  test("the server drops a device's rows when its pairing goes, and asks the registry before a send", async () => {
    // server.ts is wired in a closure no test can reach without a whole bridge; read the wiring off it.
    const src = await readFile(join(import.meta.dir, "server.ts"), "utf8");
    const forget = src.slice(src.indexOf("const forgetDevice = async"), src.indexOf("const forgetDevice = async") + 900);
    expect(forget).toContain("await push.forgetDevice(label);");
    expect(src).toContain("push.setDeviceCheck((label) => {");
  });
});
