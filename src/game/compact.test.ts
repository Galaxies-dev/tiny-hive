import { describe, expect, it } from 'vitest';
import { compactSave, deserialize, newSave, saveBytes, serialize } from './index';

describe('compactSave', () => {
  it('rounds honey and life down to 0.1 and keeps the rest', () => {
    const save = { ...newSave(1_700_000_000), honey: 123.456789, life: 999.99, gens: [3, 1, 0, 0, 0, 0], ups: 5 };
    const c = compactSave(save);
    expect(c.honey).toBe(123.4);
    expect(c.life).toBe(999.9);
    expect(c.gens).toEqual(save.gens);
    expect(c.gens).not.toBe(save.gens);
    expect(c.ups).toBe(5);
    expect(deserialize(serialize(c))).toEqual(c);
  });

  it('leaves huge numbers alone and stays valid', () => {
    const c = compactSave({ ...newSave(1), honey: 1.7e308, life: 1.7e308 });
    expect(c.honey).toBe(1.7e308);
    expect(deserialize(serialize(c))).not.toBeNull();
  });

  it('makes a typical save shorter', () => {
    const save = { ...newSave(1_700_000_000), honey: 1234.5678912345, life: 98765.4321987 };
    expect(saveBytes(compactSave(save))).toBeLessThan(saveBytes(save));
  });
});
