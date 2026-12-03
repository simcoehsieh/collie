import { afterAll, describe, expect, test } from "bun:test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { loadConfig } from "./config.ts";
import { Push, accessWithholdReason, type PushClock, type PushSender, type PushSubscription } from "./push.ts";

// FORK (2026-12-03, Meow access review `meow:access-review:2026-12-01`). Push subscriptions written
// before the Access binding existed (no device label, or an old pairing label) and a phone signed
// out of Cloudflare Access kept receiving notification previews. With the Access gate on, every send
// path must withhold a row that has no live Access binding, keep it on file, and send again once the
// page re-registers it through Access.

const dirs: string[] = [];
afterAll(async () => {
  await Promise.all(dirs.map((d) => rm(d, { recursive: true, force: true })));
});

const USER = "simcoe@example.com";
const T0 = 1_800_000_000_000;

async function accessCfg(on = true) {
  const stateDir = await mkdtemp(join(tmpdir(), "collie-push-access-"));
  dirs.push(stateDir);
  const base = { ...loadConfig(), stateDir, redact: false };
  return on
    ? { ...base, accessTeam: "team", accessAud: ["aud"], deviceAllowlist: [USER] }
    : { ...base, accessTeam: "", accessAud: [], deviceAllowlist: [] };
}

const sub = (endpoint: string): PushSubscription => ({ endpoint, keys: { p256dh: "p", auth: "a" } });

/** A clock the test moves, and the callbacks Push scheduled on it, run by `fire`. */
function fakeClock(start = T0) {
  let now = start;
  const due: { at: number; fn: () => void }[] = [];
  const clock: PushClock = {
    now: () => now,
    schedule: (fn, ms) => void due.push({ at: now + ms, fn }),
  };
  return {
    clock,
    advance(ms: number) {
      now += ms;
    },
    async fire() {
      for (const d of due.splice(0)) if (d.at <= now) d.fn();
      await Bun.sleep(5);
    },
  };
}

function bridge(cfg: Awaited<ReturnType<typeof accessCfg>>, clock: PushClock) {
  const sent: { endpoint: string; payload: string }[] = [];
  const sender: PushSender = (s, payload) => {
    sent.push({ endpoint: s.endpoint, payload: String(payload) });
    return Promise.resolve();
  };
  const push = new Push(cfg, sender, { clock });
  // Enabled without the VAPID handshake, as push.test.ts does.
  push["_enabled"] = true;
  return { push, sent, endpoints: () => sent.map((x) => x.endpoint) };
}

const BOUND = { accessUser: USER, accessExpiresAt: T0 + 3_600_000 };

describe("accessWithholdReason", () => {
  const on = { accessTeam: "team", accessAud: ["aud"], deviceAllowlist: [USER] };
  test("off when the operator did not ask for the Access gate", () => {
    expect(accessWithholdReason({}, { accessTeam: "", accessAud: [], deviceAllowlist: [] }, T0)).toBeNull();
  });
  test("half a gate configuration still requires the binding", () => {
    expect(accessWithholdReason({}, { accessTeam: "team", accessAud: [], deviceAllowlist: [] }, T0)).toBe("no Access binding");
  });
  test("a row with no binding, an ended session or a removed account is withheld", () => {
    expect(accessWithholdReason({}, on, T0)).toBe("no Access binding");
    expect(accessWithholdReason({ accessExpiresAt: T0 + 1 }, on, T0)).toBe("no Access binding");
    expect(accessWithholdReason({ accessUser: USER }, on, T0)).toBe("no Access binding");
    expect(accessWithholdReason({ accessUser: USER, accessExpiresAt: T0 }, on, T0)).toBe("Access session ended");
    expect(accessWithholdReason({ accessUser: "other@example.com", accessExpiresAt: T0 + 1 }, on, T0)).toBe(
      "Access account not allowed",
    );
    expect(accessWithholdReason({ accessUser: USER, accessExpiresAt: T0 + 1 }, on, T0)).toBeNull();
  });
});

describe("every send path withholds a row with no live Access binding", () => {
  async function setup() {
    const cfg = await accessCfg();
    const t = fakeClock();
    const b = bridge(cfg, t.clock);
    // The three rows of the 2026-12-01 review: two with no device label, one on an old pairing.
    await b.push.addSubscription(sub("https://fcm.invalid/legacy-mac"));
    await b.push.addSubscription(sub("https://web.push.apple.com/legacy-safari"));
    await b.push.addSubscription(sub("https://web.push.apple.com/legacy-phone"), { device: "Simcoe Phone", closesOwn: true });
    await b.push.addSubscription(sub("https://fcm.invalid/bound"), { device: "Cloudflare Access · " + USER, ...BOUND });
    return { cfg, t, ...b };
  }

  test("a render (an agent's reply preview) reaches only the bound row", async () => {
    const { push, endpoints } = await setup();
    await push.send({ title: "secret preview", body: "the agent said something", tag: "herd-a" });
    expect(endpoints()).toEqual(["https://fcm.invalid/bound"]);
  });

  test("a machine alert and an update notice reach only the bound row", async () => {
    const { push, endpoints, sent } = await setup();
    await push.send({ type: "machine", title: "disk", body: "95%", tag: "m" });
    await push.send({ type: "update", title: "update", body: "1.2.3" });
    expect(endpoints()).toEqual(["https://fcm.invalid/bound", "https://fcm.invalid/bound"]);
    expect(sent.some((x) => x.payload.includes("disk"))).toBe(true);
  });

  test("a clear, slotted or not, reaches only the bound row", async () => {
    const { push, endpoints } = await setup();
    await push.send({ type: "clear", tag: "herd-a" });
    await push.send({ type: "clear" });
    expect(endpoints()).toEqual(["https://fcm.invalid/bound", "https://fcm.invalid/bound"]);
  });

  test("a render held while the device looked is withheld if its session ended before it goes out late", async () => {
    const cfg = await accessCfg();
    const t = fakeClock();
    const { push, endpoints } = bridge(cfg, t.clock);
    const device = "Cloudflare Access · " + USER;
    await push.addSubscription(sub("https://fcm.invalid/phone"), { device, accessUser: USER, accessExpiresAt: T0 + 5_000 });
    push.notePoll(device);
    await push.send({ title: "secret preview", body: "x", tag: "herd-a" });
    expect(endpoints()).toEqual([]); // held: the device was looking
    t.advance(20_000); // the page went away, and the Access session ended meanwhile
    await t.fire();
    expect(endpoints()).toEqual([]);
  });

  test("the withheld rows stay on file, and a re-register through Access binds and delivers again", async () => {
    const { cfg, push, endpoints } = await setup();
    await push.send({ title: "before", body: "x" });
    // SAFETY: Push writes this file as its whole subscription list.
    const file = JSON.parse(await readFile(join(cfg.stateDir, "push-subscriptions.json"), "utf8")) as { endpoint: string }[];
    expect(file.map((r) => r.endpoint)).toHaveLength(4);
    const ack = await push.addSubscription(sub("https://web.push.apple.com/legacy-phone"), { device: "Simcoe Phone", ...BOUND });
    expect(ack.known).toBe(true);
    await push.send({ title: "after", body: "x" });
    expect(endpoints().slice(1).toSorted()).toEqual(["https://fcm.invalid/bound", "https://web.push.apple.com/legacy-phone"]);
  });

  test("a re-register WITHOUT a verified Access session drops the old binding", async () => {
    const { push, endpoints } = await setup();
    await push.addSubscription(sub("https://fcm.invalid/bound"), { device: "Cloudflare Access · " + USER });
    await push.send({ title: "x", body: "y" });
    expect(endpoints()).toEqual([]);
  });

  test("the binding survives a restart (it is read back off disk)", async () => {
    const { cfg } = await setup();
    const t = fakeClock();
    const again = bridge(cfg, t.clock);
    await again.push.loadStore();
    await again.push.send({ title: "x", body: "y" });
    expect(again.endpoints()).toEqual(["https://fcm.invalid/bound"]);
  });
});

describe("with the Access gate off nothing changes", () => {
  test("an unbound row still gets every push", async () => {
    const cfg = await accessCfg(false);
    const t = fakeClock();
    const { push, endpoints } = bridge(cfg, t.clock);
    await push.addSubscription(sub("https://fcm.invalid/plain"));
    await push.send({ title: "x", body: "y" });
    expect(endpoints()).toEqual(["https://fcm.invalid/plain"]);
  });
});

describe("the server binds a subscription to the request's Access session", () => {
  test("/api/subscribe passes the verified account and expiry, whatever label the device has", async () => {
    // server.ts is wired in a closure no test can reach without a whole bridge; read the wiring off it.
    const src = await readFile(join(import.meta.dir, "server.ts"), "utf8");
    const at = src.indexOf('if (pathname === "/api/subscribe"');
    const route = src.slice(at, at + 2400);
    expect(route).toContain("accessUser: accessUser?.email,");
    expect(route).toContain("accessExpiresAt: accessUser?.expiresAt,");
    expect(route).not.toContain("label === accessLabel(");
  });
});
