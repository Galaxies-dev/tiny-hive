export type Save = {
  v: 1; // schema version
  t: number; // last save, unix seconds
  honey: number;
  life: number; // lifetime honey, never resets, never decreases
  gens: number[]; // owned count per generator, length 6
  ups: number; // bitmask of the 18 upgrades
  jelly: number;
  queens: number; // prestige count
};

export type OfflineResult = {
  seconds: number;
  honey: number;
  capped: boolean;
};
