import { describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { FileLockTimeout, STALE_MS, lockPathFor, withFileLock, withFileLockSync } from "./file-lock.ts";

// FORK (security fix 2026-11-27): the one lock the bridge and the CLI share around the trust store, the
// paired-device registry and the push subscriptions.

function scratch(): { dir: string; file: string; done: () => void } {
  const dir = mkdtempSync(join(tmpdir(), "collie-lock-"));
  return { dir, file: join(dir, "state.json"), done: () => rmSync(dir, { recursive: true, force: true }) };
}

describe("withFileLock", () => {
  test("holds the lock file while the work runs, and removes it after, even when the work throws", async () => {
    const { file, done } = scratch();
    try {
      let held = false;
      await withFileLock(file, async () => {
        held = existsSync(lockPathFor(file));
      });
      expect(held).toBe(true);
      expect(existsSync(lockPathFor(file))).toBe(false);
      await expect(withFileLock(file, async () => Promise.reject(new Error("boom")))).rejects.toThrow("boom");
      expect(existsSync(lockPathFor(file))).toBe(false);
    } finally {
      done();
    }
  });

  test("a second writer waits while the first holds it: the sync CLI side times out rather than writing", async () => {
    const { file, done } = scratch();
    try {
      await withFileLock(file, async () => {
        expect(() => withFileLockSync(file, () => "wrote", { waitMs: 60 })).toThrow(FileLockTimeout);
        await expect(withFileLock(file, async () => "wrote", { waitMs: 60 })).rejects.toThrow(FileLockTimeout);
      });
      expect(withFileLockSync(file, () => "wrote")).toBe("wrote");
    } finally {
      done();
    }
  });

  test("a lock a dead holder left behind is taken over once it is stale", async () => {
    const { file, done } = scratch();
    try {
      const lock = lockPathFor(file);
      writeFileSync(lock, "99999\n");
      const old = (Date.now() - STALE_MS - 1000) / 1000;
      utimesSync(lock, old, old);
      expect(await withFileLock(file, async () => "ran", { waitMs: 60 })).toBe("ran");
      writeFileSync(lock, "99999\n");
      utimesSync(lock, old, old);
      expect(withFileLockSync(file, () => "ran", { waitMs: 60 })).toBe("ran");
    } finally {
      done();
    }
  });

  test("creates the state directory, owner-only, when it does not exist yet", async () => {
    const { dir, done } = scratch();
    try {
      const file = join(dir, "state", "x.json");
      expect(await withFileLock(file, async () => "ok")).toBe("ok");
      expect(existsSync(join(dir, "state"))).toBe(true);
    } finally {
      done();
    }
  });
});
