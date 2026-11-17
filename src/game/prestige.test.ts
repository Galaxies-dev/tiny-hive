import { describe, expect, it } from 'vitest';
import { canPrestige, jellyGain, newSave, prestige, type Save } from './index';

const base = (extra: Partial<Save>): Save => ({ ...newSave(500), gens: [5, 4, 3, 2, 1, 1], ups: 7, honey: 1234, ...extra });

describe('prestige', () => {
  it('needs 1e9 lifetime honey', () => {
    expect(canPrestige(base({ life: 999_999_999 }))).toBe(false);
    expect(jellyGain(base({ life: 999_999_999 }))).toBe(0);
    expect(canPrestige(base({ life: 1e9 }))).toBe(true);
    expect(jellyGain(base({ life: 1e9 }))).toBe(1);
  });

  it('grants floor(sqrt(life / 1e9))', () => {
    expect(jellyGain(base({ life: 3.99e9 }))).toBe(1);
    expect(jellyGain(base({ life: 4e9 }))).toBe(2);
    expect(jellyGain(base({ life: 1e11 }))).toBe(10);
  });

  it('subtracts jelly already granted', () => {
    expect(jellyGain(base({ life: 1e11, jelly: 4 }))).toBe(6);
    expect(jellyGain(base({ life: 1e11, jelly: 10 }))).toBe(0);
    expect(canPrestige(base({ life: 1e11, jelly: 10 }))).toBe(false);
    expect(jellyGain(base({ life: 1e11, jelly: 12 }))).toBe(0);
  });

  it('resets honey, gens and ups; keeps life; adds jelly and a queen', () => {
    const s = base({ life: 1e11, jelly: 4, queens: 2 });
    const after = prestige(s);
    expect(after).toEqual({ ...s, honey: 0, gens: [0, 0, 0, 0, 0, 0], ups: 0, jelly: 10, queens: 3 });
    expect(s.gens).toEqual([5, 4, 3, 2, 1, 1]);
    expect(canPrestige(after)).toBe(false);
  });

  it('does nothing when not allowed', () => {
    const s = base({ life: 5e8 });
    expect(prestige(s)).toEqual(s);
  });
});
