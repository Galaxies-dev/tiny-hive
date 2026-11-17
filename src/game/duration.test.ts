import { describe, expect, it } from 'vitest';
import { formatDuration, OFFLINE_CAP_SECONDS } from './index';

describe('formatDuration', () => {
  it.each([
    [0, '0 s'],
    [-5, '0 s'],
    [NaN, '0 s'],
    [59.9, '59 s'],
    [60, '1 min'],
    [3599, '59 min'],
    [3600, '1 h'],
    [3600 + 5 * 60 + 30, '1 h 5 min'],
    [8 * 3600, '8 h'],
    [OFFLINE_CAP_SECONDS, '12 h'],
  ])('%s → %s', (input, expected) => {
    expect(formatDuration(input)).toBe(expected);
  });
});
