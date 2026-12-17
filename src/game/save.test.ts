import { describe, expect, it } from 'vitest';
import { SAVE_MAX_BYTES, deserialize, newSave, pickSave, saveBytes, serialize, utf8Length, type Save } from './index';

const sample: Save = { v: 1, t: 1_800_000_123, honey: 12345.678, life: 99999.5, gens: [12, 5, 1, 0, 0, 0], ups: 0b101, jelly: 3, queens: 1, guards: 4 };

describe('save round-trip', () => {
  it('serialize -> deserialize returns the same save', () => {
    expect(deserialize(serialize(sample))).toEqual(sample);
    expect(deserialize(JSON.parse(serialize(sample)))).toEqual(sample);
    expect(deserialize(serialize(newSave(42)))).toEqual(newSave(42));
  });

  it('drops unknown keys', () => {
    const out = deserialize({ ...sample, extra: 'x' })!;
    expect(Object.keys(out).sort()).toEqual(['gens', 'guards', 'honey', 'jelly', 'life', 'queens', 't', 'ups', 'v']);
  });

  it('reads saves from before guard bees (no guards key) as 0 guards', () => {
    const { guards: _guards, ...old } = sample;
    expect(deserialize(old)).toEqual({ ...sample, guards: 0 });
    expect(deserialize(JSON.stringify(old))).toEqual({ ...sample, guards: 0 });
  });

  it('does not share the gens array with the input', () => {
    const input = { ...sample, gens: [...sample.gens] };
    const out = deserialize(input)!;
    input.gens[0] = 999;
    expect(out.gens[0]).toBe(12);
  });
});

describe('deserialize rejects bad input', () => {
  const bad: [string, unknown][] = [
    ['null', null],
    ['undefined', undefined],
    ['number', 5],
    ['array', []],
    ['garbage string', '{not json'],
    ['empty string', ''],
    ['wrong version', { ...sample, v: 2 }],
    ['missing version', { ...sample, v: undefined }],
    ['string honey', { ...sample, honey: '5' }],
    ['negative honey', { ...sample, honey: -1 }],
    ['NaN life', { ...sample, life: NaN }],
    ['infinite life', { ...sample, life: Infinity }],
    ['missing t', { ...sample, t: undefined }],
    ['negative t', { ...sample, t: -5 }],
    ['short gens', { ...sample, gens: [1, 2, 3] }],
    ['long gens', { ...sample, gens: [1, 2, 3, 4, 5, 6, 7] }],
    ['fractional gen', { ...sample, gens: [1.5, 0, 0, 0, 0, 0] }],
    ['negative gen', { ...sample, gens: [-1, 0, 0, 0, 0, 0] }],
    ['string gen', { ...sample, gens: ['1', 0, 0, 0, 0, 0] }],
    ['gens not array', { ...sample, gens: { 0: 1 } }],
    ['ups too big', { ...sample, ups: 2 ** 18 }],
    ['fractional ups', { ...sample, ups: 1.5 }],
    ['negative ups', { ...sample, ups: -1 }],
    ['fractional jelly', { ...sample, jelly: 0.5 }],
    ['negative queens', { ...sample, queens: -1 }],
    ['fractional guards', { ...sample, guards: 1.5 }],
    ['negative guards', { ...sample, guards: -1 }],
    ['string guards', { ...sample, guards: '3' }],
    ['null guards', { ...sample, guards: null }],
  ];
  it.each(bad)('%s', (_name, input) => {
    expect(deserialize(input)).toBeNull();
    if (input !== undefined && typeof input === 'object') expect(deserialize(JSON.stringify(input))).toBeNull();
  });
});

describe('save size', () => {
  it('a maxed-out save stays under 1000 bytes', () => {
    const maxed: Save = {
      v: 1,
      t: 99_999_999_999,
      honey: 1.7976931348623157e308,
      life: 1.7976931348623157e308,
      gens: [99999, 99999, 99999, 99999, 99999, 99999],
      ups: 2 ** 18 - 1,
      jelly: 1.3407807929942596e154, // floor(sqrt(MAX_VALUE / 1e9))-ish
      queens: 999_999_999,
      guards: 999_999_999,
    };
    expect(deserialize(serialize(maxed))).toEqual(maxed);
    const bytes = saveBytes(maxed);
    expect(bytes).toBeLessThan(SAVE_MAX_BYTES);
  });

  it('saveBytes counts UTF-8 bytes', () => {
    expect(saveBytes(sample)).toBe(new TextEncoder().encode(serialize(sample)).length);
    for (const str of ['abc', 'é', '€', '🐝', 'a€🐝é']) expect(utf8Length(str)).toBe(new TextEncoder().encode(str).length);
  });
});

describe('conflict rule', () => {
  const a: Save = { ...sample, life: 100, t: 10 };
  const b: Save = { ...sample, life: 200, t: 5 };
  it('higher life wins regardless of time', () => {
    expect(pickSave(a, b)).toBe(b);
    expect(pickSave(b, a)).toBe(b);
  });
  it('tie on life goes to the later t', () => {
    const c = { ...a, t: 20 };
    expect(pickSave(a, c)).toBe(c);
    expect(pickSave(c, a)).toBe(c);
    expect(pickSave(a, { ...a })).toBe(a);
  });
  it('handles missing saves', () => {
    expect(pickSave(null, null)).toBeNull();
    expect(pickSave(a, null)).toBe(a);
    expect(pickSave(null, b)).toBe(b);
  });
});
