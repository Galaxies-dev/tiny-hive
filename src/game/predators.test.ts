import { describe, expect, it } from 'vitest';
import {
  DEFENSE_MAX,
  GUARD_BASE_COST,
  OFFLINE_RAID_SHARE,
  RAID_INTERVAL_S,
  activePredators,
  applyOffline,
  buyGuard,
  canBuyGuard,
  guardCost,
  guardDefense,
  newSave,
  nextRaidDelay,
  offlineEarnings,
  offlineRaidLoss,
  pickPredator,
  prestige,
  raidsUnlocked,
  resolveRaid,
  shooRaid,
  type Save,
} from './index';

const T0 = 1_800_000_000;
const hive = (gens: number[], extra: Partial<Save> = {}): Save => ({ ...newSave(T0), gens, ...extra });

describe('when predators come', () => {
  it('leave a small hive alone (the tuned first minutes stay untouched)', () => {
    const small = hive([9, 0, 0, 0, 0, 0]);
    expect(raidsUnlocked(small)).toBe(false);
    expect(pickPredator(small, 0.5)).toBeNull();
    expect(offlineRaidLoss(small, 1000)).toBe(0);
  });

  it('wasps from 10 bees, hornets from 50, bears from 150', () => {
    expect(activePredators(hive([10, 0, 0, 0, 0, 0])).map((p) => p.id)).toEqual(['wasp']);
    expect(activePredators(hive([30, 20, 0, 0, 0, 0])).map((p) => p.id)).toEqual(['wasp', 'hornet']);
    expect(activePredators(hive([100, 30, 20, 0, 0, 0])).map((p) => p.id)).toEqual(['wasp', 'hornet', 'bear']);
  });

  it('picks only predators the hive attracts, newer ones less often', () => {
    const big = hive([100, 30, 20, 0, 0, 0]);
    const counts = { wasp: 0, hornet: 0, bear: 0 };
    for (let i = 0; i < 1000; i++) counts[pickPredator(big, i / 1000)!]++;
    expect(counts.wasp).toBeGreaterThan(counts.hornet);
    expect(counts.hornet).toBeGreaterThan(counts.bear);
    expect(counts.bear).toBeGreaterThan(0);
    expect(pickPredator(hive([10, 0, 0, 0, 0, 0]), 0.99)).toBe('wasp');
    expect(pickPredator(big, NaN)).toBe('wasp');
    expect(pickPredator(big, 1)).toBe('bear');
  });

  it('live raids are 2 to 5 minutes apart', () => {
    expect(nextRaidDelay(0)).toBe(RAID_INTERVAL_S[0]);
    expect(nextRaidDelay(0.999999)).toBeCloseTo(RAID_INTERVAL_S[1], 2);
    expect(nextRaidDelay(-3)).toBe(RAID_INTERVAL_S[0]);
  });
});

describe('guard bees', () => {
  it('cost 50 and grow like the generators', () => {
    expect(guardCost(0)).toBe(GUARD_BASE_COST);
    expect(guardCost(1)).toBeCloseTo(57.5);
    const s = hive([10, 0, 0, 0, 0, 0], { honey: 60 });
    expect(canBuyGuard(s)).toBe(true);
    const after = buyGuard(s)!;
    expect(after.guards).toBe(1);
    expect(after.honey).toBe(10);
    expect(buyGuard(after)).toBeNull();
    expect(s.guards).toBe(0); // pure
  });

  it('defense grows with guards, never reaches 100%, and weakens as the hive grows', () => {
    const small = hive([10, 0, 0, 0, 0, 0]);
    expect(guardDefense(small, 'wasp')).toBe(0);
    const few = guardDefense({ ...small, guards: 2 }, 'wasp');
    const more = guardDefense({ ...small, guards: 10 }, 'wasp');
    expect(few).toBeGreaterThan(0);
    expect(more).toBeGreaterThan(few);
    expect(guardDefense({ ...small, guards: 1e6 }, 'wasp')).toBe(DEFENSE_MAX);
    // Same guards, bigger hive: bolder wasps. Bears need more guards than wasps.
    const big = hive([200, 50, 0, 0, 0, 0], { guards: 10 });
    expect(guardDefense(big, 'wasp')).toBeLessThan(more);
    expect(guardDefense(big, 'bear')).toBeLessThan(guardDefense(big, 'wasp'));
  });

  it('reset with a new queen', () => {
    const s = hive([120, 90, 70, 50, 30, 12], { life: 4.2e9, guards: 40 });
    expect(prestige(s).guards).toBe(0);
  });
});

describe('raids', () => {
  const s = hive([100, 30, 20, 0, 0, 0], { honey: 1000, life: 5000 });

  it('a wasp that gets through steals 5% of the honey, never lifetime honey', () => {
    const { save, outcome } = resolveRaid(s, 'wasp', 0.5);
    expect(outcome).toEqual({ kind: 'wasp', repelledBy: null, stolen: 50, killed: 0 });
    expect(save.honey).toBe(950);
    expect(save.life).toBe(5000);
    expect(save.gens).toEqual(s.gens);
  });

  it('a bear steals 15%', () => {
    expect(resolveRaid(s, 'bear', 0.5).save.honey).toBe(850);
  });

  it('a hornet kills 5% of the worker bees (at least one) and takes no honey', () => {
    const { save, outcome } = resolveRaid(s, 'hornet', 0.5);
    expect(outcome.killed).toBe(5);
    expect(save.gens).toEqual([95, 30, 20, 0, 0, 0]);
    expect(save.honey).toBe(1000);
    expect(s.gens[0]).toBe(100); // pure
    const few = hive([1, 49, 0, 0, 0, 0]);
    expect(resolveRaid(few, 'hornet', 0.5).save.gens[0]).toBe(0);
    const none = hive([0, 50, 0, 0, 0, 0]);
    expect(resolveRaid(none, 'hornet', 0.5).outcome.killed).toBe(0);
  });

  it('guards hold a predator off with their defense chance', () => {
    const guarded = { ...s, guards: 30 };
    const d = guardDefense(guarded, 'wasp');
    expect(resolveRaid(guarded, 'wasp', d - 0.01).outcome.repelledBy).toBe('guards');
    expect(resolveRaid(guarded, 'wasp', d - 0.01).save).toBe(guarded);
    expect(resolveRaid(guarded, 'wasp', d + 0.01).outcome.repelledBy).toBeNull();
  });

  it('shooing it away costs nothing', () => {
    expect(shooRaid('bear')).toEqual({ kind: 'bear', repelledBy: 'player', stolen: 0, killed: 0 });
  });
});

describe('raids while away', () => {
  // 10 foragers + 10 workers = 11 honey/s, 20 bees: wasps only
  const s = hive([10, 10, 0, 0, 0, 0], { t: T0 });

  it('take at most 10% of what the bees made, and nothing from the bees themselves', () => {
    const r = offlineEarnings(s, T0 + 3600);
    expect(r.stolen).toBeCloseTo(11 * 3600 * OFFLINE_RAID_SHARE);
    expect(r.honey + r.stolen).toBeCloseTo(11 * 3600);
    const after = applyOffline(s, T0 + 3600);
    expect(after.gens).toEqual(s.gens);
    expect(after.honey).toBeCloseTo(r.honey);
    expect(after.life).toBeCloseTo(r.honey);
  });

  it('guard bees keep most of it safe', () => {
    const guarded = { ...s, guards: 30 };
    const r = offlineEarnings(guarded, T0 + 3600);
    expect(r.stolen).toBeGreaterThan(0);
    expect(r.stolen).toBeLessThan(offlineEarnings(s, T0 + 3600).stolen * 0.2);
  });

  it('hornets steal nothing (they come for bees, and bees are never lost while away)', () => {
    // wasps and hornets active: the loss is the wasps' share only
    const mid = hive([30, 20, 0, 0, 0, 0]);
    expect(offlineRaidLoss(mid, 1000)).toBeCloseTo(1000 * OFFLINE_RAID_SHARE);
  });
});
