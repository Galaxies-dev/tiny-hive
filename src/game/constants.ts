export type Generator = {
  readonly id: string;
  readonly name: string;
  readonly baseCost: number;
  readonly rate: number;
};

export const GENERATORS: readonly Generator[] = [
  { id: 'worker', name: 'Worker bee', baseCost: 15, rate: 0.1 },
  { id: 'forager', name: 'Forager', baseCost: 100, rate: 1 },
  { id: 'flower', name: 'Flower patch', baseCost: 1_100, rate: 8 },
  { id: 'bumblebee', name: 'Bumblebee', baseCost: 12_000, rate: 47 },
  { id: 'beekeeper', name: 'Beekeeper', baseCost: 130_000, rate: 260 },
  { id: 'truck', name: 'Honey truck', baseCost: 1_400_000, rate: 1_400 },
];

export const GENERATOR_COUNT = GENERATORS.length;

/** Owned count needed to unlock each upgrade tier. */
export const UPGRADE_THRESHOLDS = [10, 25, 50] as const;
/** Upgrade cost as a multiple of the generator's base cost, per tier. */
export const UPGRADE_COST_MULTIPLIERS = [10, 100, 1000] as const;
export const UPGRADE_TIERS = UPGRADE_THRESHOLDS.length;
export const UPGRADE_COUNT = GENERATOR_COUNT * UPGRADE_TIERS; // 18

export const COST_GROWTH = 1.15;
export const OFFLINE_CAP_SECONDS = 12 * 3600;
export const OFFLINE_MIN_SECONDS = 60;
export const PRESTIGE_THRESHOLD = 1e9;
export const JELLY_BONUS = 0.02;
export const TAP_BASE = 1;
export const TAP_HPS_FRACTION = 0.01;
export const SAVE_MAX_BYTES = 1000;
