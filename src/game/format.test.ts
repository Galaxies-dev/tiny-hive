import { describe, expect, it } from 'vitest';
import { formatHoney, formatRate } from './index';

describe('formatHoney', () => {
  it.each([
    [0, '0'],
    [0.9, '0'],
    [15, '15'],
    [15.99, '15'],
    [999, '999'],
    [999.99, '999'],
    [1000, '1K'],
    [1200, '1.2K'],
    [1250, '1.2K'],
    [1299, '1.2K'],
    [999_999, '999.9K'],
    [1_000_000, '1M'],
    [3_400_000, '3.4M'],
    [999_999_999, '999.9M'],
    [5_600_000_000, '5.6B'],
    [1e12, '1aa'],
    [1.5e12, '1.5aa'],
    [1e15, '1ab'],
    [1e15 - 1, '999.9aa'],
    [1e12 * 1000 ** 25, '1az'],
    [1e12 * 1000 ** 26, '1ba'],
  ])('%d -> %s', (n, s) => {
    expect(formatHoney(n)).toBe(s);
  });

  it('handles bad numbers', () => {
    expect(formatHoney(-5)).toBe('0');
    expect(formatHoney(NaN)).toBe('0');
    expect(formatHoney(-Infinity)).toBe('0');
    expect(formatHoney(Infinity)).toBe('∞');
    expect(formatHoney(Number.MAX_VALUE)).toMatch(/^\d+(\.\d)?[a-z]{2}$/);
  });

  it('never shows more than you have', () => {
    for (let e = 3; e < 300; e += 0.37) {
      const n = 10 ** e;
      expect(formatHoney(n)).not.toMatch(/^1000/);
    }
  });
});

describe('formatRate', () => {
  it.each([
    [0, '0'],
    [0.1, '0.1'],
    [0.1 * 3, '0.3'],
    [0.1 + 0.2, '0.3'],
    [0.7000000000000001, '0.7'],
    [2.5, '2.5'],
    [2, '2'],
    [9.99, '9.9'],
    [10, '10'],
    [10.7, '10'],
    [1234, '1.2K'],
    [-1, '0'],
    [NaN, '0'],
  ])('%d -> %s', (n, s) => {
    expect(formatRate(n)).toBe(s);
  });
});
