import {
  COST_GROWTH,
  GENERATORS,
  GENERATOR_COUNT,
  JELLY_BONUS,
  TAP_BASE,
  TAP_HPS_FRACTION,
  UPGRADE_COST_MULTIPLIERS,
  UPGRADE_COUNT,
  UPGRADE_THRESHOLDS,
  UPGRADE_TIERS,
} from './constants';
import type { Save } from './types';

/** Adds without overflowing to Infinity, so a save always stays serializable. */
export function safeAdd(a: number, b: number): number {
  const r = a + b;
  return r > Number.MAX_VALUE ? Number.MAX_VALUE : r;
}

export function newSave(now: number): Save {
  return {
    v: 1,
    t: Number.isFinite(now) && now > 0 ? Math.floor(now) : 0,
    honey: 0,
    life: 0,
    gens: new Array(GENERATOR_COUNT).fill(0),
    ups: 0,
    jelly: 0,
    queens: 0,
    guards: 0,
  };
}

function validGen(gen: number): boolean {
  return Number.isInteger(gen) && gen >= 0 && gen < GENERATOR_COUNT;
}

function validUpgrade(idx: number): boolean {
  return Number.isInteger(idx) && idx >= 0 && idx < UPGRADE_COUNT;
}

/** Cost of the next generator of this type when `owned` are already owned. */
export function generatorCost(index: number, owned: number): number {
  const g = GENERATORS[index];
  if (!g) return Infinity;
  return g.baseCost * Math.pow(COST_GROWTH, owned);
}

/** Bit index into `ups` for a generator's upgrade tier (0..2). */
export function upgradeIndex(gen: number, tier: number): number {
  return gen * UPGRADE_TIERS + tier;
}

export function upgradeGen(idx: number): number {
  return Math.floor(idx / UPGRADE_TIERS);
}

export function upgradeTier(idx: number): number {
  return idx % UPGRADE_TIERS;
}

export function upgradeCost(idx: number): number {
  if (!validUpgrade(idx)) return Infinity;
  return GENERATORS[upgradeGen(idx)]!.baseCost * UPGRADE_COST_MULTIPLIERS[upgradeTier(idx)]!;
}

/** Owned count needed to unlock this upgrade. */
export function upgradeThreshold(idx: number): number {
  if (!validUpgrade(idx)) return Infinity;
  return UPGRADE_THRESHOLDS[upgradeTier(idx)]!;
}

export function hasUpgrade(save: Save, idx: number): boolean {
  if (!validUpgrade(idx)) return false;
  return (save.ups & (1 << idx)) !== 0;
}

export function isUpgradeUnlocked(save: Save, idx: number): boolean {
  if (!validUpgrade(idx)) return false;
  return (save.gens[upgradeGen(idx)] ?? 0) >= upgradeThreshold(idx);
}

/** 2^(owned upgrades for this generator). */
export function upgradeMultiplier(save: Save, gen: number): number {
  if (!validGen(gen)) return 1;
  let m = 1;
  for (let tier = 0; tier < UPGRADE_TIERS; tier++) {
    if (hasUpgrade(save, upgradeIndex(gen, tier))) m *= 2;
  }
  return m;
}

export function jellyMultiplier(save: Save): number {
  return 1 + JELLY_BONUS * save.jelly;
}

/** Per-second output of ONE of this generator, including upgrades and jelly. */
export function generatorRate(save: Save, gen: number): number {
  if (!validGen(gen)) return 0;
  return GENERATORS[gen]!.rate * upgradeMultiplier(save, gen) * jellyMultiplier(save);
}

/** Per-second output of all owned generators of this type. */
export function generatorOutput(save: Save, gen: number): number {
  if (!validGen(gen)) return 0;
  return (save.gens[gen] ?? 0) * generatorRate(save, gen);
}

export function honeyPerSecond(save: Save): number {
  let total = 0;
  for (let gen = 0; gen < GENERATOR_COUNT; gen++) total += generatorOutput(save, gen);
  return Math.min(total, Number.MAX_VALUE);
}

export function tapValue(save: Save): number {
  return Math.min(TAP_BASE + TAP_HPS_FRACTION * honeyPerSecond(save), Number.MAX_VALUE);
}

function addHoney(save: Save, amount: number): Save {
  if (!(amount > 0) || !Number.isFinite(amount)) return save;
  return {
    ...save,
    gens: [...save.gens],
    honey: safeAdd(save.honey, amount),
    life: safeAdd(save.life, amount),
  };
}

export function tap(save: Save): Save {
  return addHoney(save, tapValue(save));
}

/** Adds hps * dt. Does not touch `t`. */
export function tick(save: Save, dtSeconds: number): Save {
  if (!(dtSeconds > 0) || !Number.isFinite(dtSeconds)) return save;
  return addHoney(save, honeyPerSecond(save) * dtSeconds);
}

export function canBuyGenerator(save: Save, gen: number): boolean {
  if (!validGen(gen)) return false;
  return save.honey >= generatorCost(gen, save.gens[gen] ?? 0);
}

export function buyGenerator(save: Save, gen: number): Save | null {
  if (!canBuyGenerator(save, gen)) return null;
  const cost = generatorCost(gen, save.gens[gen] ?? 0);
  const gens = [...save.gens];
  gens[gen] = (gens[gen] ?? 0) + 1;
  return { ...save, gens, honey: Math.max(0, save.honey - cost) };
}

export function canBuyUpgrade(save: Save, idx: number): boolean {
  if (!validUpgrade(idx)) return false;
  if (hasUpgrade(save, idx) || !isUpgradeUnlocked(save, idx)) return false;
  return save.honey >= upgradeCost(idx);
}

export function buyUpgrade(save: Save, idx: number): Save | null {
  if (!canBuyUpgrade(save, idx)) return null;
  return {
    ...save,
    gens: [...save.gens],
    honey: Math.max(0, save.honey - upgradeCost(idx)),
    ups: save.ups | (1 << idx),
  };
}
