import { describe, expect, it } from 'vitest';
import { MAX_FLYERS, WORLD_CAPS, hiveStage, newSave, upgradeIndex, world, type Save } from './index';

const withGens = (gens: number[], ups = 0): Save => ({ ...newSave(1), gens, ups });

describe('hive stage', () => {
  it('starts small and grows with everything owned', () => {
    expect(hiveStage(withGens([0, 0, 0, 0, 0, 0]))).toBe(1);
    expect(hiveStage(withGens([9, 0, 0, 0, 0, 0]))).toBe(1);
    expect(hiveStage(withGens([5, 5, 0, 0, 0, 0]))).toBe(2);
    expect(hiveStage(withGens([30, 20, 0, 0, 0, 0]))).toBe(3);
    expect(hiveStage(withGens([50, 50, 30, 20, 0, 0]))).toBe(4);
  });

  it('a new queen (generators reset) starts a small hive again', () => {
    expect(hiveStage({ ...withGens([0, 0, 0, 0, 0, 0]), queens: 1, jelly: 5 })).toBe(1);
  });
});

describe('world sprites', () => {
  it('shows each bought generator with its own sprite', () => {
    const w = world(withGens([2, 1, 1, 1, 1, 1]));
    expect(w.flyers).toEqual({ worker: 2, forager: 1, bumble: 1 });
    expect(w.ground).toEqual({ flower: 1, beekeeper: 1, truck: 1 });
  });

  it('caps each kind and the flyers in total', () => {
    const w = world(withGens([500, 500, 500, 500, 500, 500]));
    expect(w.flyers.bumble).toBe(WORLD_CAPS.bumble);
    expect(w.flyers.forager).toBe(WORLD_CAPS.forager);
    expect(w.flyers.worker + w.flyers.forager + w.flyers.bumble).toBeLessThanOrEqual(MAX_FLYERS);
    expect(w.ground).toEqual({ flower: WORLD_CAPS.flower, beekeeper: WORLD_CAPS.beekeeper, truck: 1 });
  });

  it('shows a few guard bees at the door', () => {
    expect(world({ ...withGens([10, 0, 0, 0, 0, 0]), guards: 2 }).guards).toBe(2);
    expect(world({ ...withGens([10, 0, 0, 0, 0, 0]), guards: 40 }).guards).toBe(WORLD_CAPS.guard);
  });

  it('adds a decoration per upgrade tier of each generator', () => {
    const ups = (1 << upgradeIndex(0, 0)) | (1 << upgradeIndex(0, 1)) | (1 << upgradeIndex(2, 0));
    expect(world(withGens([30, 0, 10, 0, 0, 0], ups)).deco).toEqual([2, 0, 1, 0, 0, 0]);
  });
});
