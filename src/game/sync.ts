/**
 * Cloud sync rules, pure. The app layer (src/state/cloud.ts) does the Clerk calls; this file only
 * decides when a write may happen and which save wins.
 *
 * Times are unix seconds.
 */
import { applyOffline, offlineEarnings, shouldShowAway } from './offline';
import { pickSave } from './save';
import type { OfflineResult, Save } from './types';

/** Why a write is attempted. */
export type WriteTrigger =
  | 'purchase' // bought a bee or an upgrade (throttled)
  | 'prestige' // new queen (throttled)
  | 'background' // app goes to the background (see BACKGROUND_MIN_GAP_S)
  | 'reconcile' // the cloud had no save, or an older one than this device (after a read)
  | 'signOut' // last write before signing out
  | 'force'; // debug menu

export type SyncState = {
  /** Last successful write. */
  lastWriteAt: number | null;
  /** Last attempt, successful or not. */
  lastAttemptAt: number | null;
  /** A write failed and nothing has succeeded since ("not synced yet"). */
  dirty: boolean;
  /** Failed writes in a row, drives the backoff. */
  failures: number;
};

export const WRITE_THROTTLE_S = 30;
/**
 * Going to the background is the write that matters (it's what the other device reads), so it
 * isn't held back by the 30 s throttle after a purchase. It still never fires twice within a few
 * seconds (fast app switching).
 */
export const BACKGROUND_MIN_GAP_S = 5;
export const BACKOFF_MAX_S = 15 * 60;

export const initialSyncState = (): SyncState => ({ lastWriteAt: null, lastAttemptAt: null, dirty: false, failures: 0 });

/** Seconds to wait after `failures` failed writes in a row: 30, 60, 120 … capped at 15 min. */
export function backoffSeconds(failures: number): number {
  if (failures <= 0) return 0;
  return Math.min(WRITE_THROTTLE_S * 2 ** (failures - 1), BACKOFF_MAX_S);
}

/** Whether a write for `trigger` may go out now. */
export function canWrite(s: SyncState, trigger: WriteTrigger, now: number): boolean {
  switch (trigger) {
    case 'signOut':
    case 'force':
    case 'reconcile':
      return true;
    case 'background':
      return s.lastAttemptAt === null || now - s.lastAttemptAt >= BACKGROUND_MIN_GAP_S;
    case 'purchase':
    case 'prestige': {
      if (s.lastAttemptAt !== null && now - s.lastAttemptAt < WRITE_THROTTLE_S) return false;
      if (s.failures > 0 && s.lastAttemptAt !== null && now - s.lastAttemptAt < backoffSeconds(s.failures)) return false;
      return true;
    }
  }
}

export function writeSucceeded(_s: SyncState, now: number): SyncState {
  return { lastWriteAt: now, lastAttemptAt: now, dirty: false, failures: 0 };
}

export function writeFailed(s: SyncState, now: number): SyncState {
  return { ...s, lastAttemptAt: now, dirty: true, failures: s.failures + 1 };
}

export type CloudResolution = {
  /** The save to play on. */
  save: Save;
  /** Which side won. 'local' also covers "no cloud save yet". */
  kept: 'local' | 'cloud';
  /** The cloud needs this device's save (it had none, or an older one). */
  needsWrite: boolean;
  /** When the cloud save won: "While you were away" counted from the cloud save's `t`. */
  away: OfflineResult | null;
};

/**
 * Conflict rule: the save with the higher lifetime honey wins (`life` only grows, so no clocks
 * are needed). Both sides are first brought forward to `now` with offline earnings, so a device
 * that sat idle for a night can't beat real play on the other device just because its own offline
 * payout was already applied. A tie keeps the local save. `local` is the save this device plays
 * on right now (its offline earnings already paid by resume()).
 */
export function resolveCloud(local: Save, cloud: Save | null, now: number): CloudResolution {
  if (!cloud) return { save: local, kept: 'local', needsWrite: true, away: null };
  const localNow = applyOffline(local, now);
  const cloudNow = applyOffline(cloud, now);
  const winner = pickSave(localNow, cloudNow);
  if (winner === cloudNow && cloudNow.life > localNow.life) {
    const result = offlineEarnings(cloud, now);
    return { save: cloudNow, kept: 'cloud', needsWrite: false, away: shouldShowAway(result) ? result : null };
  }
  return { save: local, kept: 'local', needsWrite: localNow.life > cloudNow.life, away: null };
}

/**
 * Write guard: only overwrite the cloud save with one that beats it under the conflict rule.
 * Without it, a device with less progress (an idle iPad going to the background) replaced the
 * other device's better save, and that progress vanished from the cloud.
 */
export function shouldOverwriteCloud(local: Save, cloud: Save | null, now: number): boolean {
  return resolveCloud(local, cloud, now).needsWrite;
}
