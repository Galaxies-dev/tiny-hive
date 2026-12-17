import { describe, expect, it } from 'vitest';
import { applyOffline, newSave, offlineEarnings, shouldShowAway, type Save } from './index';

const T0 = 1_800_000_000;
// 10 honey/s from 3 bees: too small a hive for predators (see predators.test.ts for raided hives)
const s: Save = { ...newSave(T0), gens: [0, 2, 1, 0, 0, 0] };

describe('offline earnings', () => {
  it('pays hps * elapsed at 100%', () => {
    const r = offlineEarnings(s, T0 + 3600);
    expect(r).toEqual({ seconds: 3600, honey: 36000, capped: false, stolen: 0 });
    expect(shouldShowAway(r)).toBe(true);
  });

  it('caps at 12 hours', () => {
    const r = offlineEarnings(s, T0 + 3 * 86400);
    expect(r.seconds).toBe(43200);
    expect(r.honey).toBe(432000);
    expect(r.capped).toBe(true);
    expect(offlineEarnings(s, T0 + 43200).capped).toBe(false);
  });

  it('does not show the away screen under 60 s', () => {
    const r = offlineEarnings(s, T0 + 59);
    expect(r.honey).toBe(590);
    expect(shouldShowAway(r)).toBe(false);
    expect(shouldShowAway(offlineEarnings(s, T0 + 60))).toBe(true);
  });

  it('a backwards clock pays nothing and t never moves backwards', () => {
    const r = offlineEarnings(s, T0 - 86400);
    expect(r).toEqual({ seconds: 0, honey: 0, capped: false, stolen: 0 });
    const after = applyOffline(s, T0 - 86400);
    expect(after.t).toBe(T0);
    expect(after.honey).toBe(0);
    expect(offlineEarnings(s, NaN).honey).toBe(0);
    expect(applyOffline(s, NaN).t).toBe(T0);
  });

  it('applyOffline adds to honey and life and moves t forward', () => {
    const start = { ...s, honey: 5, life: 100 };
    const after = applyOffline(start, T0 + 100);
    expect(after.honey).toBe(1005);
    expect(after.life).toBe(1100);
    expect(after.t).toBe(T0 + 100);
    expect(start.t).toBe(T0);
    // applying again at the same time pays nothing more
    expect(applyOffline(after, T0 + 100).honey).toBe(1005);
  });
});

describe('shouldShowAway with no bees', () => {
  it('stays hidden when nothing was made, however long the player was away', () => {
    const empty = newSave(T0);
    expect(shouldShowAway(offlineEarnings(empty, T0 + 3600))).toBe(false);
  });
});
