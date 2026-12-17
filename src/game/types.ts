export type Save = {
  v: 1; // schema version
  t: number; // last save, unix seconds
  honey: number;
  life: number; // lifetime honey, never resets, never decreases
  gens: number[]; // owned count per generator, length 6
  ups: number; // bitmask of the 18 upgrades
  jelly: number;
  queens: number; // prestige count
  guards: number; // guard bees (predators). Optional in stored saves: missing = 0
};

export type OfflineResult = {
  seconds: number;
  honey: number;
  capped: boolean;
  /** Honey predators carried off while away (already taken out of `honey`). */
  stolen: number;
};
