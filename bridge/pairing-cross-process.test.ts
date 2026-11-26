import { afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { cmdDevicesRevoke, type PairingDeps } from "../cli/pairing.ts";
import { capture, context, fakeExec } from "../cli/fakes.ts";
import { EXIT } from "../cli/io.ts";
import { realFiles } from "../cli/sys.ts";
import { withFileLockSync } from "./file-lock.ts";
import { DEVICES_FILENAME, filePairingIo, PairingStore, sha256Hex, type PairingIo, type PairedRegistry } from "./pairing.ts";

// FORK (security fix 2026-11-27, run-4 `collie:pairing:cross-process-registry-write-revocation-race`).
//
// The bridge's `lastSeenAt` stamp re-reads the registry and renames a stamped copy over it. A CLI revoke
// that landed between that read and the rename was written over, and the revoked device was let in again.
// The CLI verb is run here INSIDE the bridge's write (the hook below), with the real lock both sides take
// in production and a short wait: it must either fail without touching the file or survive the rename.

const roots: string[] = [];
afterAll(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true });
});

const T = 1_800_000_000_000;

function rig() {
  const stateDir = mkdtempSync(join(tmpdir(), "collie-pairing-xproc-"));
  roots.push(stateDir);
  const path = join(stateDir, DEVICES_FILENAME);
  const real = filePairingIo(stateDir);
  let hook: (() => void) | null = null;
  const io: PairingIo = {
    ...real,
    async writeRegistry(registry: PairedRegistry) {
      const run = hook;
      hook = null;
      run?.();
      await real.writeRegistry(registry);
    },
  };
  const cli = (): { code: number; deps: PairingDeps & { io: ReturnType<typeof capture> } } => {
    const deps = {
      ctx: context({}, { stateDir }),
      io: capture(),
      files: realFiles,
      exec: fakeExec(),
      // The production wiring (cli/program.ts), with a wait short enough for a test.
      lockRegistry: <R>(fn: () => R): R => withFileLockSync(path, fn, { waitMs: 100 }),
    };
    return { code: cmdDevicesRevoke(deps, ["gone"]), deps };
  };
  const onDisk = (): string[] => (JSON.parse(readFileSync(path, "utf8")) as PairedRegistry).devices.map((d) => d.label);
  return { io, path, cli, onDisk, setHook: (h: () => void) => (hook = h) };
}

describe("a CLI revoke and the bridge's stamp", () => {
  test("a revoke the CLI reports as done is never written over by a stamp in flight", async () => {
    const r = rig();
    await filePairingIo(join(r.path, "..")).writeRegistry({
      devices: [
        { label: "keep", tokenHash: sha256Hex("k"), createdAt: 1, lastSeenAt: 0 },
        { label: "gone", tokenHash: sha256Hex("g"), createdAt: 1, lastSeenAt: T },
      ],
    });
    const store = new PairingStore(r.io, () => T);
    let during: { code: number; err: string[] } | null = null;
    r.setHook(() => {
      const { code, deps } = r.cli();
      during = { code, err: deps.io.stderr };
    });
    // `keep` was last seen long ago, so this resolve queues its stamp: a read, then the hooked write.
    expect(store.resolve("k")?.label).toBe("keep");
    await store.idle();
    expect(during).not.toBeNull();
    const ran = during!;
    if (ran.code === EXIT.OK) {
      // The CLI said "revoked": the device must stay revoked on disk and at the gate.
      expect(r.onDisk()).toEqual(["keep"]);
    } else {
      // It could not take the lock while the bridge held it, said so, and changed nothing.
      expect(ran.err.join("\n")).toContain("being written by the running bridge");
      expect(r.onDisk()).toEqual(["keep", "gone"]);
      // Run again once the bridge is done: it lands, and stays.
      expect(r.cli().code).toBe(EXIT.OK);
      expect(r.onDisk()).toEqual(["keep"]);
    }
    expect(new PairingStore(filePairingIo(join(r.path, "..")), () => T).resolve("g")).toBeNull();
  });
});
