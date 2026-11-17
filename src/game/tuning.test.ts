import { describe, expect, it } from 'vitest';
import { GENERATORS, buyGenerator, generatorCost, newSave, tap, tick, type Save } from './index';

/**
 * Tuning check from the spec: a player tapping ~5 times a second who greedily buys the
 * cheapest affordable generator. First generator within 15 s, first Forager within 2 min.
 */

/** Cheapest generator the player can afford right now, or -1. */
function cheapestAffordable(s: Save): number {
  let pick = -1;
  for (let g = 0; g < GENERATORS.length; g++) {
    const cost = generatorCost(g, s.gens[g]!);
    if (cost <= s.honey && (pick < 0 || cost < generatorCost(pick, s.gens[pick]!))) pick = g;
  }
  return pick;
}

/** Generator with the best rate per honey overall (the player saves up for it). */
function bestValueTarget(s: Save): number {
  let pick = 0;
  for (let g = 1; g < GENERATORS.length; g++) {
    if (GENERATORS[g]!.rate / generatorCost(g, s.gens[g]!) > GENERATORS[pick]!.rate / generatorCost(pick, s.gens[pick]!)) pick = g;
  }
  return pick;
}

type Strategy = 'cheapest' | 'bestValue';

function simulate(maxSeconds: number, strategy: Strategy = 'cheapest') {
  const TAPS_PER_SECOND = 5;
  const dt = 1 / TAPS_PER_SECOND;
  let s: Save = newSave(0);
  const firstBuy: (number | null)[] = GENERATORS.map(() => null);
  for (let step = 1; step * dt <= maxSeconds; step++) {
    const time = step * dt;
    s = tick(tap(s), dt);
    for (;;) {
      const pick = strategy === 'cheapest' ? cheapestAffordable(s) : bestValueTarget(s);
      if (pick < 0 || generatorCost(pick, s.gens[pick]!) > s.honey) break;
      s = buyGenerator(s, pick)!;
      if (firstBuy[pick] === null) firstBuy[pick] = time;
    }
  }
  return { firstBuy, save: s };
}

describe('tuning', () => {
  const { firstBuy, save } = simulate(600);
  it('reports the first ten minutes', () => {
    console.log(
      'tuning: first buy (s):',
      GENERATORS.map((g, i) => `${g.id}=${firstBuy[i] ?? '-'}`).join(' '),
      '| gens after 10 min:',
      save.gens.join(','),
    );
  });
  it('reports a smarter player (saves for the best rate per honey)', () => {
    const smart = simulate(600, 'bestValue');
    console.log('tuning (bestValue): first buy (s):', GENERATORS.map((g, i) => `${g.id}=${smart.firstBuy[i] ?? '-'}`).join(' '), '| gens after 10 min:', smart.save.gens.join(','));
  });
  it('first worker within 15 s', () => {
    expect(firstBuy[0]).not.toBeNull();
    expect(firstBuy[0]!).toBeLessThanOrEqual(15);
  });
  it('first forager within 2 minutes', () => {
    expect(firstBuy[1]).not.toBeNull();
    expect(firstBuy[1]!).toBeLessThanOrEqual(120);
  });
});
