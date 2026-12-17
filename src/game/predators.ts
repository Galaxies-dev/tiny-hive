/**
 * Predators and guard bees (player idea, 17.12.2026). Wasps and bears come for the honey, hornets
 * for the bees. Guard bees drive them off. Pure: the store (src/state/store.ts) owns the timer and
 * passes in the random numbers, so every outcome here is testable.
 *
 * Kept cozy on purpose:
 * - Raids only start once the hive is established (RAIDS_FROM bees), so the tuned first minutes
 *   are untouched.
 * - Stolen honey comes out of `honey` only. `life` never decreases (the sync rule relies on it).
 * - While the player is away, raids only take a share of what the bees made (at most
 *   OFFLINE_RAID_SHARE, less with guards) and never kill bees.
 */
import { COST_GROWTH, GENERATOR_COUNT } from './constants';
import type { Save } from './types';

export type PredatorKind = 'wasp' | 'hornet' | 'bear';

export type Predator = {
  readonly id: PredatorKind;
  readonly name: string;
  /** Plural, for "Wasps took …". */
  readonly plural: string;
  /** Total bees owned (all generators) before this one shows up. */
  readonly from: number;
  /** How many guards it takes to hold it off, relative to a wasp. */
  readonly strength: number;
  /** Share of banked honey it takes when it gets through. */
  readonly steal: number;
  /** Share of worker bees it kills when it gets through (at least one). */
  readonly kill: number;
};

export const PREDATORS: readonly Predator[] = [
  { id: 'wasp', name: 'Wasp', plural: 'Wasps', from: 10, strength: 1, steal: 0.05, kill: 0 },
  { id: 'hornet', name: 'Hornet', plural: 'Hornets', from: 50, strength: 2, steal: 0, kill: 0.05 },
  { id: 'bear', name: 'Bear', plural: 'Bears', from: 150, strength: 4, steal: 0.15, kill: 0 },
];

/** Raids start with the first predator (hive stage 2). */
export const RAIDS_FROM = PREDATORS[0]!.from;
export const GUARD_BASE_COST = 50;
/** Defense never reaches 100%: a raid can always get through, but rarely. */
export const DEFENSE_MAX = 0.95;
/** Every this many bees, a predator needs one more guard per strength to be held off half the time. */
export const BEES_PER_THREAT = 25;
/** Base guards per strength needed for 50% defense, before hive size is added. */
export const THREAT_BASE = 2;
/** Live play: seconds between raids (uniform in this range). */
export const RAID_INTERVAL_S = [120, 300] as const;
/** Live play: seconds a predator hovers before it strikes. Tapping it in time shoos it away. */
export const RAID_WINDOW_S = 8;
/** While away: at most this share of the bees' work is stolen (with no guards). */
export const OFFLINE_RAID_SHARE = 0.1;

export type RaidOutcome = {
  kind: PredatorKind;
  /** Who stopped it, or null if it got through. */
  repelledBy: 'guards' | 'player' | null;
  stolen: number;
  killed: number;
};

export function predator(kind: PredatorKind): Predator {
  return PREDATORS.find((p) => p.id === kind)!;
}

function beesOwned(save: Save): number {
  let n = 0;
  for (let i = 0; i < GENERATOR_COUNT; i++) n += save.gens[i] ?? 0;
  return n;
}

export function raidsUnlocked(save: Save): boolean {
  return beesOwned(save) >= RAIDS_FROM;
}

/** Predators that can attack this hive now, in order of appearance. */
export function activePredators(save: Save): Predator[] {
  const owned = beesOwned(save);
  return PREDATORS.filter((p) => owned >= p.from);
}

/** Picks the raider for `r` in [0, 1): the newest kind comes a bit less often. Null before raids start. */
export function pickPredator(save: Save, r: number): PredatorKind | null {
  const list = activePredators(save);
  if (list.length === 0) return null;
  const weights = list.map((_, i) => 1 / (i + 1));
  const total = weights.reduce((a, b) => a + b, 0);
  let x = clamp01(r) * total;
  for (let i = 0; i < list.length; i++) {
    x -= weights[i]!;
    if (x < 0) return list[i]!.id;
  }
  return list[list.length - 1]!.id;
}

/** Seconds until the next live raid, for `r` in [0, 1). */
export function nextRaidDelay(r: number): number {
  const [lo, hi] = RAID_INTERVAL_S;
  return lo + clamp01(r) * (hi - lo);
}

/** Chance (0..DEFENSE_MAX) that the guards drive this predator off. Bigger hives draw bolder raiders. */
export function guardDefense(save: Save, kind: PredatorKind): number {
  const g = save.guards;
  if (!(g > 0)) return 0;
  const threat = predator(kind).strength * (THREAT_BASE + beesOwned(save) / BEES_PER_THREAT);
  return Math.min(g / (g + threat), DEFENSE_MAX);
}

export function guardCost(owned: number): number {
  return GUARD_BASE_COST * Math.pow(COST_GROWTH, owned);
}

export function canBuyGuard(save: Save): boolean {
  return save.honey >= guardCost(save.guards);
}

export function buyGuard(save: Save): Save | null {
  if (!canBuyGuard(save)) return null;
  return { ...save, gens: [...save.gens], guards: save.guards + 1, honey: Math.max(0, save.honey - guardCost(save.guards)) };
}

/**
 * The predator strikes: the guards hold it off with probability guardDefense (`r` in [0, 1)),
 * otherwise it steals honey or kills worker bees. Never touches `life`.
 */
export function resolveRaid(save: Save, kind: PredatorKind, r: number): { save: Save; outcome: RaidOutcome } {
  if (clamp01(r) < guardDefense(save, kind)) return { save, outcome: { kind, repelledBy: 'guards', stolen: 0, killed: 0 } };
  const p = predator(kind);
  const stolen = save.honey * p.steal;
  const workers = save.gens[0] ?? 0;
  const killed = p.kill > 0 && workers > 0 ? Math.min(workers, Math.max(1, Math.ceil(workers * p.kill))) : 0;
  const gens = [...save.gens];
  gens[0] = workers - killed;
  return {
    save: { ...save, gens, honey: Math.max(0, save.honey - stolen) },
    outcome: { kind, repelledBy: null, stolen, killed },
  };
}

/** The player tapped the predator away in time. */
export function shooRaid(kind: PredatorKind): RaidOutcome {
  return { kind, repelledBy: 'player', stolen: 0, killed: 0 };
}

/**
 * While away: the share of `earned` honey that thieving predators (wasps, bears) carry off,
 * averaged over the thieves this hive attracts. Deterministic, so the away screen and the sync
 * rule see the same number on every device.
 */
export function offlineRaidLoss(save: Save, earned: number): number {
  if (!(earned > 0)) return 0;
  const thieves = activePredators(save).filter((p) => p.steal > 0);
  if (thieves.length === 0) return 0;
  const avgDefense = thieves.reduce((sum, p) => sum + guardDefense(save, p.id), 0) / thieves.length;
  return earned * OFFLINE_RAID_SHARE * (1 - avgDefense);
}

function clamp01(r: number): number {
  return Number.isFinite(r) ? Math.min(Math.max(r, 0), 0.999999) : 0;
}
