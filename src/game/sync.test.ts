import { describe, expect, it } from 'vitest';
import {
  BACKGROUND_MIN_GAP_S,
  BACKOFF_MAX_S,
  WRITE_THROTTLE_S,
  applyOffline,
  backoffSeconds,
  canWrite,
  initialSyncState,
  newSave,
  resolveCloud,
  shouldOverwriteCloud,
  writeFailed,
  writeSucceeded,
  type Save,
} from './index';

const T0 = 1_800_000_000;
const withLife = (life: number, t: number, workers = 0): Save => ({ ...newSave(t), honey: life, life, gens: [workers, 0, 0, 0, 0, 0] });

describe('write throttle', () => {
  it('lets the first write of every kind through', () => {
    const s = initialSyncState();
    for (const trig of ['purchase', 'prestige', 'background', 'reconcile', 'signOut', 'force'] as const) {
      expect(canWrite(s, trig, T0)).toBe(true);
    }
  });

  it('allows at most one purchase write per 30 s', () => {
    const s = writeSucceeded(initialSyncState(), T0);
    expect(canWrite(s, 'purchase', T0 + 1)).toBe(false);
    expect(canWrite(s, 'purchase', T0 + WRITE_THROTTLE_S - 1)).toBe(false);
    expect(canWrite(s, 'purchase', T0 + WRITE_THROTTLE_S)).toBe(true);
    expect(canWrite(s, 'prestige', T0 + 10)).toBe(false);
  });

  it('lets the background write through after a recent purchase write, but not twice in a few seconds', () => {
    const s = writeSucceeded(initialSyncState(), T0);
    expect(canWrite(s, 'background', T0 + 1)).toBe(false);
    expect(canWrite(s, 'background', T0 + BACKGROUND_MIN_GAP_S)).toBe(true);
  });

  it('always lets sign-out, reconcile and forced writes through', () => {
    const s = writeSucceeded(initialSyncState(), T0);
    expect(canWrite(s, 'signOut', T0)).toBe(true);
    expect(canWrite(s, 'reconcile', T0)).toBe(true);
    expect(canWrite(s, 'force', T0)).toBe(true);
  });
});

describe('failed writes', () => {
  it('set the dirty flag and clear it on the next success', () => {
    const failed = writeFailed(initialSyncState(), T0);
    expect(failed.dirty).toBe(true);
    expect(failed.failures).toBe(1);
    const ok = writeSucceeded(failed, T0 + 100);
    expect(ok).toEqual({ lastWriteAt: T0 + 100, lastAttemptAt: T0 + 100, dirty: false, failures: 0 });
  });

  it('back off exponentially up to 15 minutes', () => {
    expect(backoffSeconds(0)).toBe(0);
    expect(backoffSeconds(1)).toBe(30);
    expect(backoffSeconds(2)).toBe(60);
    expect(backoffSeconds(3)).toBe(120);
    expect(backoffSeconds(20)).toBe(BACKOFF_MAX_S);
  });

  it('hold purchase writes back during the backoff', () => {
    let s = initialSyncState();
    s = writeFailed(s, T0);
    s = writeFailed(s, T0 + 30);
    s = writeFailed(s, T0 + 90); // 3 failures: wait 120 s
    expect(canWrite(s, 'purchase', T0 + 90 + 60)).toBe(false);
    expect(canWrite(s, 'purchase', T0 + 90 + 120)).toBe(true);
  });
});

describe('conflict rule (resolveCloud)', () => {
  it('keeps the local save and asks for a write when the cloud has none', () => {
    const local = withLife(500, T0);
    const r = resolveCloud(local, null, T0);
    expect(r).toEqual({ save: local, kept: 'local', needsWrite: true, away: null });
  });

  it('the higher lifetime honey wins', () => {
    const local = withLife(100, T0);
    const cloud = withLife(5000, T0);
    expect(resolveCloud(local, cloud, T0).kept).toBe('cloud');
    expect(resolveCloud(cloud, local, T0).kept).toBe('local');
    expect(resolveCloud(cloud, local, T0).needsWrite).toBe(true);
  });

  it('a tie keeps the local save and writes nothing', () => {
    const s = withLife(100, T0);
    const r = resolveCloud(s, { ...s, gens: [...s.gens] }, T0);
    expect(r.kept).toBe('local');
    expect(r.needsWrite).toBe(false);
  });

  it('a fresh guest hive loses to the cloud save (sign back in after signing out)', () => {
    const cloud = withLife(80_000, T0, 50); // 50 workers = 5 honey/s
    const guest = newSave(T0 + 3600);
    const r = resolveCloud(guest, cloud, T0 + 3600);
    expect(r.kept).toBe('cloud');
    // "While you were away" counts from the cloud save's t
    // (no guard bees: wasps take 10% of the bees' work while away)
    expect(r.away).toEqual({ seconds: 3600, honey: 3600 * 5 * 0.9, capped: false, stolen: 3600 * 5 * 0.1 });
    expect(r.save.life).toBe(80_000 + 3600 * 5 * 0.9);
    expect(r.save.t).toBe(T0 + 3600);
  });

  it('compares both saves brought forward to now (idle device vs. played device)', () => {
    // iPad: lots of workers, idle all night, its own offline payout already applied by resume().
    const ipadBefore = withLife(1000, T0, 100); // 10 honey/s
    const ipad = applyOffline(ipadBefore, T0 + 8 * 3600); // life 1000 + 259,200 (288,000 minus wasps)
    // iPhone played this morning and wrote at T0 + 8 h - 60 s with more lifetime honey.
    const iphone = withLife(300_000, T0 + 8 * 3600 - 60, 100);
    const r = resolveCloud(ipad, iphone, T0 + 8 * 3600);
    expect(r.kept).toBe('cloud');
    // 60 s since the iPhone wrote: exactly the threshold, so the iPad shows a small away screen
    expect(r.away).toEqual({ seconds: 60, honey: 540, capped: false, stolen: 60 });
  });

  it('does not show an away screen when the cloud save is only seconds old', () => {
    const cloud = withLife(5000, T0 - 5, 10);
    const r = resolveCloud(withLife(10, T0), cloud, T0);
    expect(r.kept).toBe('cloud');
    expect(r.away).toBeNull();
  });
});

describe('write guard (shouldOverwriteCloud)', () => {
  it('writes when the cloud has no save', () => {
    expect(shouldOverwriteCloud(withLife(10, T0), null, T0)).toBe(true);
  });

  it('writes when this device has more lifetime honey', () => {
    expect(shouldOverwriteCloud(withLife(500, T0), withLife(100, T0), T0)).toBe(true);
  });

  it('never overwrites a better cloud save (the iPad 186 over iPhone 219 bug)', () => {
    const iphone = withLife(219, T0 - 20, 3);
    const ipad = withLife(186, T0, 3);
    expect(shouldOverwriteCloud(ipad, iphone, T0)).toBe(false);
  });

  it('does not rewrite an identical save', () => {
    const s = withLife(100, T0);
    expect(shouldOverwriteCloud(s, { ...s, gens: [...s.gens] }, T0)).toBe(false);
  });
});
