import { GENERATOR_COUNT, PRESTIGE_THRESHOLD } from './constants';
import type { Save } from './types';

/** Total jelly earned by this lifetime honey (before subtracting what was granted). */
export function totalJellyFor(life: number): number {
  if (!(life > 0)) return 0;
  return Math.floor(Math.sqrt(life / PRESTIGE_THRESHOLD));
}

/** Jelly a prestige would grant now: floor(sqrt(life / 1e9)) minus jelly already granted. */
export function jellyGain(save: Save): number {
  return Math.max(0, totalJellyFor(save.life) - save.jelly);
}

export function canPrestige(save: Save): boolean {
  return save.life >= PRESTIGE_THRESHOLD && jellyGain(save) > 0;
}

/** Resets honey, generators, upgrades and guards; keeps life; adds jelly; queens + 1. Unchanged if not allowed. */
export function prestige(save: Save): Save {
  if (!canPrestige(save)) return save;
  return {
    ...save,
    honey: 0,
    gens: new Array(GENERATOR_COUNT).fill(0),
    ups: 0,
    guards: 0,
    jelly: save.jelly + jellyGain(save),
    queens: save.queens + 1,
  };
}
