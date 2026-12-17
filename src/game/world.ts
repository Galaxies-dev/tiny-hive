/**
 * What the little island world shows for a save: the hive grows with the number of bees and
 * generators owned, each generator has its own sprites (flyers or things on the ground), and each
 * generator's upgrades add decorations. Pure: the UI only draws what this returns.
 */
import { GENERATOR_COUNT, UPGRADE_TIERS } from './constants';
import { hasUpgrade, upgradeIndex } from './economy';
import type { Save } from './types';

export type HiveStage = 1 | 2 | 3 | 4;

/** Total owned (all generators) needed for each stage. */
export const HIVE_STAGE_AT = [0, 10, 50, 150] as const;

/** Most sprites of each kind on screen, so the world never floods. */
export const WORLD_CAPS = { worker: 6, forager: 4, bumble: 3, flower: 5, beekeeper: 2, truck: 1, guard: 3 } as const;
export const MAX_FLYERS = 10;

export type World = {
  stage: HiveStage;
  /** Bees flying around the hive. */
  flyers: { worker: number; forager: number; bumble: number };
  /** Things on the island. */
  ground: { flower: number; beekeeper: number; truck: number };
  /** Decorations per generator (0..3), from that generator's upgrades. */
  deco: number[];
  /** Guard bees standing watch at the hive door. */
  guards: number;
};

export function totalOwned(save: Save): number {
  let n = 0;
  for (let i = 0; i < GENERATOR_COUNT; i++) n += save.gens[i] ?? 0;
  return n;
}

export function hiveStage(save: Save): HiveStage {
  const owned = totalOwned(save);
  let stage = 1;
  for (let s = 0; s < HIVE_STAGE_AT.length; s++) if (owned >= HIVE_STAGE_AT[s]!) stage = s + 1;
  return stage as HiveStage;
}

export function upgradesOwnedFor(save: Save, gen: number): number {
  let n = 0;
  for (let tier = 0; tier < UPGRADE_TIERS; tier++) if (hasUpgrade(save, upgradeIndex(gen, tier))) n++;
  return n;
}

export function world(save: Save): World {
  const g = (i: number) => save.gens[i] ?? 0;
  // Rarer bees get their place first; workers fill what's left of the flying slots.
  const bumble = Math.min(g(3), WORLD_CAPS.bumble);
  const forager = Math.min(g(1), WORLD_CAPS.forager, MAX_FLYERS - bumble);
  const worker = Math.min(g(0), WORLD_CAPS.worker, MAX_FLYERS - bumble - forager);
  return {
    stage: hiveStage(save),
    flyers: { worker, forager, bumble },
    ground: {
      flower: Math.min(g(2), WORLD_CAPS.flower),
      beekeeper: Math.min(g(4), WORLD_CAPS.beekeeper),
      truck: Math.min(g(5), WORLD_CAPS.truck),
    },
    deco: Array.from({ length: GENERATOR_COUNT }, (_, i) => upgradesOwnedFor(save, i)),
    guards: Math.min(save.guards, WORLD_CAPS.guard),
  };
}
