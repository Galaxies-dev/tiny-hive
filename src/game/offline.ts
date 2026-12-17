import { OFFLINE_CAP_SECONDS, OFFLINE_MIN_SECONDS } from './constants';
import { honeyPerSecond, safeAdd } from './economy';
import { offlineRaidLoss } from './predators';
import type { OfflineResult, Save } from './types';

/**
 * Earnings since save.t at 100% rate, capped at 12h, minus what predators took (guard bees keep
 * that down, see offlineRaidLoss). Backwards clock pays nothing.
 */
export function offlineEarnings(save: Save, nowSeconds: number): OfflineResult {
  const elapsed = nowSeconds - save.t;
  if (!Number.isFinite(elapsed) || elapsed <= 0) return { seconds: 0, honey: 0, capped: false, stolen: 0 };
  const capped = elapsed > OFFLINE_CAP_SECONDS;
  const seconds = capped ? OFFLINE_CAP_SECONDS : elapsed;
  const made = Math.min(honeyPerSecond(save) * seconds, Number.MAX_VALUE);
  const stolen = offlineRaidLoss(save, made);
  return { seconds, honey: made - stolen, capped, stolen };
}

/** Adds offline honey to honey and life, and moves t forward (never backwards). */
export function applyOffline(save: Save, nowSeconds: number): Save {
  const { honey } = offlineEarnings(save, nowSeconds);
  const t = Number.isFinite(nowSeconds) ? Math.max(save.t, nowSeconds) : save.t;
  return {
    ...save,
    gens: [...save.gens],
    t,
    honey: safeAdd(save.honey, honey),
    life: safeAdd(save.life, honey),
  };
}

/** The "While you were away" screen: at least a minute away, and the bees made something. */
export function shouldShowAway(result: OfflineResult): boolean {
  return result.seconds >= OFFLINE_MIN_SECONDS && result.honey > 0;
}

/**
 * "Naive clock" (debug toggle, for the video): how milestone 2 would have behaved without any
 * guards. Pays rate x (now - t) with no cap, and moves `t` to `now` even when the clock went
 * backwards. Setting the clock back and then forward again pays the same hours twice, forever.
 * Never used unless the debug toggle is on.
 */
export function offlineEarningsNaive(save: Save, nowSeconds: number): OfflineResult {
  const elapsed = nowSeconds - save.t;
  if (!Number.isFinite(elapsed) || elapsed <= 0) return { seconds: 0, honey: 0, capped: false, stolen: 0 };
  return { seconds: elapsed, honey: Math.min(honeyPerSecond(save) * elapsed, Number.MAX_VALUE), capped: false, stolen: 0 };
}

export function applyOfflineNaive(save: Save, nowSeconds: number): Save {
  const { honey } = offlineEarningsNaive(save, nowSeconds);
  const t = Number.isFinite(nowSeconds) ? nowSeconds : save.t; // trusts the clock, even backwards
  return { ...save, gens: [...save.gens], t: Math.max(0, t), honey: safeAdd(save.honey, honey), life: safeAdd(save.life, honey) };
}
