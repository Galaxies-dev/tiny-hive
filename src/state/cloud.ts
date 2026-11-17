/**
 * Cloud save in Clerk user metadata. MMKV stays the source of truth during play; Clerk holds a
 * copy so the save follows the player. The rules (throttle, backoff, conflict) are pure and live
 * in src/game/sync.ts; this file only talks to Clerk.
 *
 * - Write: going to the background, after a purchase (throttled), the last write before sign-out.
 *   `user.updateMetadata({ unsafeMetadata: { save } })` merges keys; never `user.update()`.
 * - Read: sign-in, cold start, back in the foreground. `user.reload()` first, so the iPad sees
 *   what the iPhone just wrote.
 * - A failed write never blocks play and never shows a dialog: it sets the dirty flag
 *   ("not synced yet" in settings) and retries on the next trigger.
 */
import { getClerkInstance, isClerkAPIResponseError } from '@clerk/expo';
import { useSyncExternalStore } from 'react';

import {
  canWrite,
  deserialize,
  initialSyncState,
  resolveCloud,
  shouldOverwriteCloud,
  writeFailed,
  writeSucceeded,
  type Save,
  type SyncState,
  type WriteTrigger,
} from '@/game';
import { clock } from '@/state/clock';
import { game } from '@/state/store';

export type ReadReason = 'signIn' | 'coldStart' | 'foreground' | 'force';

export type CloudStatus = SyncState & {
  /** A read or write is in flight. */
  busy: boolean;
  /** Last successful read. */
  lastReadAt: number | null;
  /** One line for the player after the first sign-in on this device, e.g. which save was kept. */
  notice: string | null;
  /** Debug menu: what the last forced write or read did. */
  debugResult: string | null;
  /** An Apple sign-in just finished: offer Face ID once (milestone 5). */
  faceIdOfferDue: boolean;
};

let status: CloudStatus = { ...initialSyncState(), busy: false, lastReadAt: null, notice: null, debugResult: null, faceIdOfferDue: false };
const listeners = new Set<() => void>();

function set(next: Partial<CloudStatus>) {
  status = { ...status, ...next };
  for (const l of listeners) l();
}

// Wall-clock seconds for the throttle (not the debug game clock: skipping 8 hours must not
// unlock a write).
const wallNow = () => Math.floor(Date.now() / 1000);

function currentUser() {
  try {
    const clerk = getClerkInstance();
    return clerk.loaded ? (clerk.user ?? null) : null;
  } catch {
    return null;
  }
}

function describeError(e: unknown): string {
  if (isClerkAPIResponseError(e)) {
    const first = e.errors?.[0];
    if (e.status === 429) return 'rate limited (429)';
    return `${e.status ?? ''} ${first?.code ?? ''} ${first?.longMessage ?? first?.message ?? ''}`.trim();
  }
  return e instanceof Error ? e.message : String(e);
}

/** Set by the sign-in buttons just before the session starts, so the read says which save was kept. */
let signInPending = false;

/** Serialize Clerk calls: a read and a write must not overlap (a stale read could win). */
let queue: Promise<unknown> = Promise.resolve();
function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job);
  queue = run.catch(() => undefined);
  return run;
}

async function doWrite(trigger: WriteTrigger): Promise<boolean> {
  const user = currentUser();
  if (!user) return false;
  const now = wallNow();
  if (!canWrite(status, trigger, now)) return false;
  const save: Save = game.snapshot();
  set({ busy: true });
  try {
    // Never overwrite a better save another device wrote (the conflict rule, applied to writes
    // too). 'reconcile' comes straight after a read, so it skips the extra reload.
    if (trigger !== 'reconcile') {
      const fresh = await user.reload();
      const inCloud = deserialize((fresh.unsafeMetadata as { save?: unknown } | undefined)?.save);
      if (!shouldOverwriteCloud(save, inCloud, Math.floor(clock.now()))) {
        set({ ...writeSucceeded(status, now), busy: false });
        console.log(`[cloud] write skipped (${trigger}): the cloud save is ahead once both are brought to now (stored life cloud=${inCloud ? Math.floor(inCloud.life) : 'none'}, local=${Math.floor(save.life)})`);
        return true;
      }
    }
    await user.updateMetadata({ unsafeMetadata: { save } });
    set({ ...writeSucceeded(status, now), busy: false });
    console.log(`[cloud] write ok (${trigger}) life=${Math.floor(save.life)}`);
    return true;
  } catch (e) {
    const why = describeError(e);
    if (why.includes('429')) console.warn('[cloud] Clerk rate limit on write: our write frequency is too high', trigger);
    else console.warn('[cloud] write failed', trigger, why);
    set({ ...writeFailed(status, now), busy: false });
    return false;
  }
}

async function doRead(reason: ReadReason): Promise<string> {
  const user = currentUser();
  if (!user) return 'not signed in';
  set({ busy: true });
  let cloud: Save | null;
  try {
    const fresh = await user.reload();
    cloud = deserialize((fresh.unsafeMetadata as { save?: unknown } | undefined)?.save);
  } catch (e) {
    set({ busy: false });
    console.warn('[cloud] read failed', reason, describeError(e));
    return `read failed: ${describeError(e)}`;
  }
  const local = game.get();
  const r = resolveCloud(local, cloud, Math.floor(clock.now()));
  game.adoptCloud(r);
  set({ busy: false, lastReadAt: wallNow() });

  if (reason === 'signIn') {
    set({
      notice: !cloud
        ? 'Your hive is now saved to your account.'
        : r.kept === 'cloud'
          ? 'Welcome back! Loaded the hive from your account.'
          : 'Kept the hive on this device: it had more honey.',
    });
  }
  console.log(`[cloud] read (${reason}): cloud life=${cloud ? Math.floor(cloud.life) : 'none'}, local life=${Math.floor(local.life)} -> kept ${r.kept}`);
  if (r.needsWrite) await doWrite('reconcile');
  return !cloud ? 'no cloud save yet, wrote this one' : r.kept === 'cloud' ? 'cloud save won, loaded it' : 'local save kept';
}

export const cloud = {
  /** Sign-in buttons call this right before the Apple flow, so the first read reports which save was kept. */
  beginSignIn() {
    signInPending = true;
  },
  cancelSignIn() {
    signInPending = false;
  },

  /** Apple sign-in finished: the Face ID offer may show once the hive is visible. */
  markAppleSignIn() {
    set({ faceIdOfferDue: true });
  },
  clearFaceIdOffer() {
    set({ faceIdOfferDue: false });
  },

  /** A session became active (sign-in, or a stored session on cold start). */
  onSignedIn() {
    const reason: ReadReason = signInPending ? 'signIn' : 'coldStart';
    signInPending = false;
    return enqueue(() => doRead(reason));
  },

  onForeground() {
    if (!currentUser()) return;
    return enqueue(() => doRead('foreground'));
  },

  onBackground() {
    if (!currentUser()) return;
    return enqueue(() => doWrite('background'));
  },

  onPurchase(trigger: 'purchase' | 'prestige' = 'purchase') {
    if (!currentUser()) return;
    return enqueue(() => doWrite(trigger));
  },

  /**
   * One last write, then sign out and start a fresh guest hive. Returns false (and stays signed
   * in) when the last write fails, unless `force` is set: the settings screen asks first.
   */
  async signOut({ force = false }: { force?: boolean } = {}): Promise<boolean> {
    const wrote = await enqueue(() => doWrite('signOut'));
    if (!wrote && !force) return false;
    await getClerkInstance().signOut();
    game.resetLocal();
    set({ ...initialSyncState(), lastReadAt: null, notice: null });
    return true;
  },

  /** Deletes the Clerk user (and with it the cloud save) and the local save. Throws on failure. */
  async deleteAccount(): Promise<void> {
    const user = currentUser();
    if (!user) throw new Error('Not signed in');
    await enqueue(() => user.delete());
    try {
      await getClerkInstance().signOut();
    } catch {
      // The session usually ends with the user.
    }
    game.resetLocal();
    set({ ...initialSyncState(), lastReadAt: null, notice: null });
  },

  /**
   * The session ended without our sign-out (account deleted on another device, session expired or
   * revoked). Keep playing the local hive as a guest, but forget the old account's sync status.
   */
  onSessionEnded() {
    signInPending = false;
    set({ ...initialSyncState(), lastReadAt: null, notice: null });
  },

  clearNotice() {
    set({ notice: null });
  },

  /** Debug menu: write now, ignoring the throttle. */
  async forceWrite() {
    const ok = await enqueue(() => doWrite('force'));
    set({ debugResult: currentUser() ? (ok ? `write ok at ${new Date().toLocaleTimeString()}` : 'write failed') : 'not signed in' });
  },

  /** Debug menu: read now, with the conflict rule applied. */
  async forceRead() {
    const result = await enqueue(() => doRead('force'));
    set({ debugResult: `read: ${result} (${new Date().toLocaleTimeString()})` });
  },

  /** Debug menu: what's in Clerk right now (after a reload), without applying it. */
  async peek(): Promise<Save | null> {
    const user = currentUser();
    if (!user) return null;
    const fresh = await user.reload();
    return deserialize((fresh.unsafeMetadata as { save?: unknown } | undefined)?.save);
  },
};

game.setPurchaseListener((trigger) => void cloud.onPurchase(trigger));

export function useCloudStatus(): CloudStatus {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => status,
  );
}
