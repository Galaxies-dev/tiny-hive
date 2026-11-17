import { describe, expect, it } from 'vitest';
import { OFFLINE_CAP_SECONDS, applyOffline, applyOfflineNaive, newSave, offlineEarnings, offlineEarningsNaive, type Save } from './index';

const T0 = 1_800_000_000;
const H = 3600;
// 100 workers = 10 honey/s
const hive = (t = T0): Save => ({ ...newSave(t), gens: [100, 0, 0, 0, 0, 0] });

/** Clock back by `back` seconds, come back, then clock forward to real time again. */
function backAndForth(apply: (s: Save, now: number) => Save, back: number, rounds: number) {
  let s = hive();
  for (let i = 0; i < rounds; i++) {
    s = apply(s, T0 - back); // device clock set back
    s = apply(s, T0); // and forward again (no real time has passed)
  }
  return s;
}

describe('naive clock (debug toggle) shows the exploit', () => {
  it('pays the same hours again after setting the clock back and forward', () => {
    const s = backAndForth(applyOfflineNaive, 8 * H, 3);
    expect(s.honey).toBe(3 * 8 * H * 10); // 24 h of honey for 0 real seconds
  });

  it('has no cap', () => {
    expect(offlineEarningsNaive(hive(), T0 + 3 * 24 * H).seconds).toBe(3 * 24 * H);
  });
});

describe('hardened default clock', () => {
  it('pays nothing for setting the clock back and forward', () => {
    const s = backAndForth(applyOffline, 8 * H, 3);
    expect(s.honey).toBe(0);
    expect(s.t).toBe(T0);
  });

  it('a backwards clock pays nothing and never moves t backwards', () => {
    const s = applyOffline(hive(), T0 - H);
    expect(s.honey).toBe(0);
    expect(s.t).toBe(T0);
  });

  it('after a forward jump and back, real time must catch up before anything is paid', () => {
    let s = applyOffline(hive(), T0 + 8 * H); // clock forward 8 h: paid (can't be told apart)
    const after = s.honey;
    s = applyOffline(s, T0 + 60); // clock back to real time, 60 s later
    expect(s.honey).toBe(after);
    expect(s.t).toBe(T0 + 8 * H);
  });

  it('the 12 h cap always applies', () => {
    const r = offlineEarnings(hive(), T0 + 3 * 24 * H);
    expect(r.seconds).toBe(OFFLINE_CAP_SECONDS);
    expect(r.capped).toBe(true);
  });
});
