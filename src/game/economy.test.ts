import { describe, expect, it } from 'vitest';
import {
  GENERATORS,
  buyGenerator,
  buyUpgrade,
  generatorCost,
  generatorOutput,
  generatorRate,
  hasUpgrade,
  honeyPerSecond,
  isUpgradeUnlocked,
  jellyMultiplier,
  newSave,
  tap,
  tapValue,
  tick,
  upgradeCost,
  upgradeIndex,
  upgradeMultiplier,
  type Save,
} from './index';

const withGens = (gens: number[], extra: Partial<Save> = {}): Save => ({ ...newSave(1000), gens, ...extra });

describe('generators', () => {
  it('has the six bees from the spec', () => {
    expect(GENERATORS.map((g) => g.id)).toEqual(['worker', 'forager', 'flower', 'bumblebee', 'beekeeper', 'truck']);
    expect(GENERATORS.map((g) => g.baseCost)).toEqual([15, 100, 1100, 12000, 130000, 1400000]);
    expect(GENERATORS.map((g) => g.rate)).toEqual([0.1, 1, 8, 47, 260, 1400]);
  });

  it('cost curve is baseCost * 1.15^owned', () => {
    expect(generatorCost(0, 0)).toBe(15);
    expect(generatorCost(0, 1)).toBeCloseTo(17.25);
    expect(generatorCost(0, 10)).toBeCloseTo(15 * 1.15 ** 10);
    expect(generatorCost(5, 3)).toBeCloseTo(1_400_000 * 1.15 ** 3);
    for (let n = 0; n < 50; n++) expect(generatorCost(1, n + 1)).toBeGreaterThan(generatorCost(1, n));
  });

  it('new save is empty', () => {
    const s = newSave(1234);
    expect(s).toEqual({ v: 1, t: 1234, honey: 0, life: 0, gens: [0, 0, 0, 0, 0, 0], ups: 0, jelly: 0, queens: 0, guards: 0 });
    expect(honeyPerSecond(s)).toBe(0);
  });
});

describe('production', () => {
  it('sums owned generators', () => {
    const s = withGens([10, 2, 1, 0, 0, 0]);
    expect(honeyPerSecond(s)).toBeCloseTo(10 * 0.1 + 2 * 1 + 8);
    expect(generatorOutput(s, 1)).toBe(2);
  });

  it('each upgrade doubles that generator only', () => {
    const ups = (1 << upgradeIndex(1, 0)) | (1 << upgradeIndex(1, 2));
    const s = withGens([10, 2, 0, 0, 0, 0], { ups });
    expect(upgradeMultiplier(s, 1)).toBe(4);
    expect(upgradeMultiplier(s, 0)).toBe(1);
    expect(generatorRate(s, 1)).toBe(4);
    expect(honeyPerSecond(s)).toBeCloseTo(1 + 8);
    const all = withGens([1, 1, 1, 1, 1, 1], { ups: 2 ** 18 - 1 });
    for (let g = 0; g < 6; g++) expect(upgradeMultiplier(all, g)).toBe(8);
  });

  it('jelly adds 2% each to everything', () => {
    const s = withGens([0, 10, 0, 0, 0, 0], { jelly: 5 });
    expect(jellyMultiplier(s)).toBeCloseTo(1.1);
    expect(honeyPerSecond(s)).toBeCloseTo(11);
    const both = { ...s, ups: 1 << upgradeIndex(1, 0) };
    expect(generatorRate(both, 1)).toBeCloseTo(2.2);
  });
});

describe('tap and tick', () => {
  it('tap gives 1 + 1% of hps to honey and life', () => {
    const s = withGens([0, 100, 0, 0, 0, 0]);
    expect(tapValue(newSave(0))).toBe(1);
    expect(tapValue(s)).toBeCloseTo(2);
    const after = tap(s);
    expect(after.honey).toBeCloseTo(2);
    expect(after.life).toBeCloseTo(2);
    expect(s.honey).toBe(0);
  });

  it('tick adds hps * dt and leaves t alone', () => {
    const s = withGens([0, 3, 0, 0, 0, 0]);
    const after = tick(s, 2.5);
    expect(after.honey).toBeCloseTo(7.5);
    expect(after.life).toBeCloseTo(7.5);
    expect(after.t).toBe(s.t);
    expect(s.honey).toBe(0);
  });

  it('tick ignores bad dt', () => {
    const s = withGens([0, 3, 0, 0, 0, 0]);
    for (const dt of [0, -5, NaN, Infinity]) expect(tick(s, dt)).toEqual(s);
  });

  it('never overflows to Infinity', () => {
    const s = withGens([1e15, 1e15, 1e15, 1e15, 1e15, 1e15], { honey: Number.MAX_VALUE, life: Number.MAX_VALUE });
    const after = tick(tap(s), 1e9);
    expect(Number.isFinite(after.honey)).toBe(true);
    expect(Number.isFinite(after.life)).toBe(true);
  });
});

describe('buying', () => {
  it('buys a generator when affordable', () => {
    const s = { ...newSave(0), honey: 20 };
    const after = buyGenerator(s, 0)!;
    expect(after.gens[0]).toBe(1);
    expect(after.honey).toBeCloseTo(5);
    expect(s.gens[0]).toBe(0);
    expect(buyGenerator(after, 0)).toBeNull(); // 17.25 > 5
    expect(buyGenerator({ ...newSave(0), honey: 99.99 }, 1)).toBeNull();
    expect(buyGenerator({ ...newSave(0), honey: 1e9 }, 6)).toBeNull();
    expect(buyGenerator({ ...newSave(0), honey: 1e9 }, -1)).toBeNull();
  });

  it('upgrade cost is 10x/100x/1000x base cost', () => {
    expect(upgradeCost(upgradeIndex(0, 0))).toBe(150);
    expect(upgradeCost(upgradeIndex(0, 1))).toBe(1500);
    expect(upgradeCost(upgradeIndex(0, 2))).toBe(15000);
    expect(upgradeCost(upgradeIndex(5, 2))).toBe(1.4e9);
  });

  it('upgrade is locked until the threshold', () => {
    const idx = upgradeIndex(1, 1); // forager tier 2, unlocks at 25
    const rich = withGens([0, 24, 0, 0, 0, 0], { honey: 1e9 });
    expect(isUpgradeUnlocked(rich, idx)).toBe(false);
    expect(buyUpgrade(rich, idx)).toBeNull();
    const unlocked = withGens([0, 25, 0, 0, 0, 0], { honey: 1e9 });
    expect(isUpgradeUnlocked(unlocked, idx)).toBe(true);
    const bought = buyUpgrade(unlocked, idx)!;
    expect(hasUpgrade(bought, idx)).toBe(true);
    expect(bought.honey).toBe(1e9 - 10000);
    expect(hasUpgrade(unlocked, idx)).toBe(false);
  });

  it('cannot buy an upgrade twice or without honey', () => {
    const idx = upgradeIndex(0, 0);
    const s = withGens([10, 0, 0, 0, 0, 0], { honey: 149 });
    expect(buyUpgrade(s, idx)).toBeNull();
    const bought = buyUpgrade({ ...s, honey: 1000 }, idx)!;
    expect(bought.honey).toBe(850);
    expect(buyUpgrade(bought, idx)).toBeNull();
    expect(buyUpgrade(bought, 18)).toBeNull();
  });
});
