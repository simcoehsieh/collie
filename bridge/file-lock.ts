import { closeSync, mkdirSync, openSync, statSync, unlinkSync, writeSync } from "node:fs";
import { mkdir, open, stat, unlink } from "node:fs/promises";
import { dirname } from "node:path";

// ── ONE WRITER AT A TIME, ACROSS PROCESSES (FORK, security fix 2026-11-27) ────────────────────────
//
// Three state files are written by the running bridge AND by a `collie` CLI run in another process:
// the crew trust store (`crew remove`, `crew deputy`), the paired-device registry (`devices revoke`,
// `set-expiry`, `clear-expiry`) and the push subscriptions (`push forget`, `devices revoke`). Each
// writer used to read, change and write the whole file on its own, so a bridge write that started
// before a CLI revocation could land after it and put the revoked row back. Every read-modify-write
// of those files now runs inside this lock and re-reads the file inside it, so a change is always
// applied to what is on disk at that moment.
//
// THE LOCK IS A FILE created with O_EXCL (`<file>.lock`): every platform Bun runs on has it without a
// native module, and an async writer (the bridge) and a sync one (the CLI's registry verbs) can share
// it. A holder that died leaves the file behind, so a lock older than {@link STALE_MS} is taken over:
// a crash costs at most that long. The work it guards is a read and a rename, far below it.

/** A lock file older than this is a dead holder's, and is taken over. */
export const STALE_MS = 10_000;
/** How long a writer waits for the lock before it gives up and throws. */
export const WAIT_MS = 15_000;
const RETRY_MS = 20;

export interface FileLockOptions {
  /** How long to wait for a held lock. Default {@link WAIT_MS}. */
  readonly waitMs?: number;
  /** The clock the wait and the staleness are measured on. */
  readonly now?: () => number;
}

/** The lock file that guards `file`. */
export function lockPathFor(file: string): string {
  return `${file}.lock`;
}

/** Thrown when the lock stayed held for the whole wait. */
export class FileLockTimeout extends Error {
  constructor(readonly lock: string) {
    super(`timed out waiting for ${lock} (another collie process is writing it)`);
    this.name = "FileLockTimeout";
  }
}

function codeOf(err: unknown): unknown {
  return typeof err === "object" && err !== null && "code" in err ? (err as { code?: unknown }).code : undefined;
}

/** Run `fn` holding the lock on `file`. A stale lock is taken over; a live one is waited for. */
export async function withFileLock<T>(file: string, fn: () => Promise<T>, opts: FileLockOptions = {}): Promise<T> {
  const lock = lockPathFor(file);
  const now = opts.now ?? Date.now;
  const deadline = now() + (opts.waitMs ?? WAIT_MS);
  // The state directory may not exist yet (a first write); it is created owner-only, as every writer does.
  await mkdir(dirname(lock), { recursive: true, mode: 0o700 });
  for (;;) {
    try {
      const handle = await open(lock, "wx", 0o600);
      try {
        await handle.write(`${process.pid}\n`);
      } finally {
        await handle.close();
      }
      break;
    } catch (err) {
      if (codeOf(err) !== "EEXIST") throw err;
      let st;
      try {
        st = await stat(lock);
      } catch (statErr) {
        if (codeOf(statErr) === "ENOENT") continue; // released between the open and the stat
        throw statErr;
      }
      if (Date.now() - st.mtimeMs > STALE_MS) {
        // Re-check right before the unlink, so a lock another waiter has JUST re-created is not the
        // one removed.
        const again = await stat(lock).catch(() => null);
        if (again !== null && again.ino === st.ino && again.mtimeMs === st.mtimeMs) await unlink(lock).catch(() => undefined);
        continue;
      }
      if (now() >= deadline) throw new FileLockTimeout(lock);
      await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
    }
  }
  try {
    return await fn();
  } finally {
    await unlink(lock).catch(() => undefined);
  }
}

function sleepSync(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/** {@link withFileLock} for a synchronous writer (the CLI's registry verbs): the same file, the same rules. */
export function withFileLockSync<T>(file: string, fn: () => T, opts: FileLockOptions = {}): T {
  const lock = lockPathFor(file);
  const now = opts.now ?? Date.now;
  const deadline = now() + (opts.waitMs ?? WAIT_MS);
  mkdirSync(dirname(lock), { recursive: true, mode: 0o700 });
  for (;;) {
    try {
      const fd = openSync(lock, "wx", 0o600);
      try {
        writeSync(fd, `${process.pid}\n`);
      } finally {
        closeSync(fd);
      }
      break;
    } catch (err) {
      if (codeOf(err) !== "EEXIST") throw err;
      let st;
      try {
        st = statSync(lock);
      } catch (statErr) {
        if (codeOf(statErr) === "ENOENT") continue;
        throw statErr;
      }
      if (Date.now() - st.mtimeMs > STALE_MS) {
        try {
          const again = statSync(lock);
          if (again.ino === st.ino && again.mtimeMs === st.mtimeMs) unlinkSync(lock);
        } catch {
          /* another writer took it over first */
        }
        continue;
      }
      if (now() >= deadline) throw new FileLockTimeout(lock);
      sleepSync(RETRY_MS);
    }
  }
  try {
    return fn();
  } finally {
    try {
      unlinkSync(lock);
    } catch {
      /* already gone */
    }
  }
}
