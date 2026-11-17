/**
 * Game store. Holds the single current Save, persists it to MMKV, and notifies React through
 * useSyncExternalStore. The game module (src/game) stays pure; this file owns time and storage.
 */
import { useSyncExternalStore } from 'react';

import {
  applyOffline,
  applyOfflineNaive,
  buyGenerator,
  buyUpgrade,
  canPrestige,
  compactSave,
  deserialize,
  newSave,
  offlineEarnings,
  offlineEarningsNaive,
  prestige,
  serialize,
  shouldShowAway,
  tap,
  tapValue,
  tick,
  type CloudResolution,
  type OfflineResult,
  type Save,
} from '@/game';
import { clock, naiveClock } from '@/state/clock';
import { KEYS, storage } from '@/state/storage';

const nowSeconds = () => Math.floor(clock.now());

/** Hardened by default; the debug "naive clock" toggle swaps in the unguarded versions. */
const earnings = (save: Save, now: number) => (naiveClock.get() ? offlineEarningsNaive(save, now) : offlineEarnings(save, now));
const payOffline = (save: Save, now: number) => (naiveClock.get() ? applyOfflineNaive(save, now) : applyOffline(save, now));
/** The stored time never moves backwards, unless the naive clock is on. */
const stampTime = (t: number, now: number) => (naiveClock.get() ? now : Math.max(t, now));

function load(): Save {
  const raw = storage.getString(KEYS.save);
  return (raw && deserialize(raw)) || newSave(nowSeconds());
}

type State = {
  save: Save;
  /** Set when the player comes back after at least a minute: drives "While you were away". */
  away: OfflineResult | null;
  /** Increments on every collect, so the honey counter can celebrate. */
  collects: number;
};

let state: State = { save: load(), away: null, collects: 0 };
const listeners = new Set<() => void>();

function emit(next: Partial<State>) {
  state = { ...state, ...next };
  for (const l of listeners) l();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Longest step the live loop simulates. Anything longer is time away, paid by resume(). */
const MAX_LIVE_STEP = 0.25;
/** Live play is written to MMKV this often (it's a ~150 byte string, MMKV is synchronous). */
const PERSIST_EVERY_MS = 2000;
let lastPersist = 0;
/** Called after every purchase and prestige (the cloud layer throttles its writes). */
let onPurchase: ((trigger: 'purchase' | 'prestige') => void) | null = null;
/**
 * True from going to the background until resume() runs. A loop tick can fire before the
 * AppState 'active' event; without this it would autosave `t = now` and wipe the time away.
 */
let suspended = false;

export const game = {
  get: () => state.save,

  /** Writes the save to MMKV, stamping `t` with the current game time. */
  persist() {
    const save = compactSave({ ...state.save, t: stampTime(state.save.t, nowSeconds()) });
    storage.set(KEYS.save, serialize(save));
    lastPersist = Date.now();
    state = { ...state, save };
  },

  /**
   * Coming back: cold start, returning to the foreground, or the debug clock skip.
   * Pays offline earnings from the save's `t` (12 h cap) and shows "While you were away"
   * when at least a minute passed. The honey is in the save right away, so nothing is lost if
   * the app is closed before Collect.
   */
  resume() {
    suspended = false;
    const now = nowSeconds();
    const result = earnings(state.save, now);
    let away = state.away;
    if (shouldShowAway(result)) {
      // Came back again before collecting: one screen for both trips.
      away = away
        ? { seconds: away.seconds + result.seconds, honey: away.honey + result.honey, capped: away.capped || result.capped }
        : result;
    }
    emit({ save: payOffline(state.save, now), away });
    game.persist();
  },

  /**
   * Debug: move the game clock forward and come back, as one synchronous step. Splitting the two
   * let the 2 s autosave stamp `t` with the skipped clock in between, which swallowed the hour.
   */
  skipTime(seconds: number) {
    clock.skip(seconds);
    game.resume();
  },

  collect() {
    emit({ away: null, collects: state.collects + 1 });
  },

  /** Returns the honey gained by the tap. */
  tap(): number {
    const gained = tapValue(state.save);
    emit({ save: tap(state.save) });
    return gained;
  },

  buyGenerator(gen: number): boolean {
    const next = buyGenerator(state.save, gen);
    if (!next) return false;
    emit({ save: next });
    game.persist();
    onPurchase?.('purchase');
    return true;
  },

  buyUpgrade(idx: number): boolean {
    const next = buyUpgrade(state.save, idx);
    if (!next) return false;
    emit({ save: next });
    game.persist();
    onPurchase?.('purchase');
    return true;
  },

  /** New queen: resets honey, bees and upgrades for royal jelly (+2% each, forever). */
  prestige(): boolean {
    if (!canPrestige(state.save)) return false;
    emit({ save: prestige(state.save) });
    game.persist();
    onPurchase?.('prestige');
    return true;
  },

  setPurchaseListener(fn: ((trigger: 'purchase' | 'prestige') => void) | null) {
    onPurchase = fn;
  },

  /** The save as written to MMKV right now (persists first, so `t` is current). */
  snapshot(): Save {
    game.persist();
    return state.save;
  },

  /**
   * A cloud read decided the cloud save wins (see resolveCloud in src/game/sync.ts): play on it,
   * and replace any pending "While you were away" with the one counted from the cloud save's `t`.
   */
  adoptCloud(resolution: CloudResolution) {
    if (resolution.kept !== 'cloud') return;
    emit({ save: resolution.save, away: resolution.away });
    game.persist();
  },

  /** Going to the background: save now, and stop the live loop until resume(). */
  suspend() {
    game.persist();
    suspended = true;
  },

  /** Live loop step, in real seconds. */
  advance(dtSeconds: number) {
    if (suspended) return;
    const dt = Math.min(Math.max(dtSeconds, 0), MAX_LIVE_STEP);
    if (dt === 0) return;
    emit({ save: tick(state.save, dt) });
    if (Date.now() - lastPersist >= PERSIST_EVERY_MS) game.persist();
  },

  /** Debug only, for testing (not for filming): a hive past the new-queen threshold. */
  loadTestHive() {
    const now = nowSeconds();
    emit({ save: { v: 1, t: now, honey: 2.5e9, life: 4.2e9, gens: [120, 90, 70, 50, 30, 12], ups: 0b111111111111111111, jelly: 0, queens: 0 }, away: null });
    game.persist();
  },

  /** Debug reset, sign-out and account deletion: start a fresh guest hive on this device. */
  resetLocal() {
    emit({ save: newSave(nowSeconds()), away: null });
    game.persist();
  },
};

/** Subscribe to a slice of the save. The selector must return a primitive (or a stable value). */
export function useGame<T>(selector: (s: Save) => T): T {
  return useSyncExternalStore(subscribe, () => selector(state.save));
}

export function useAway(): OfflineResult | null {
  return useSyncExternalStore(subscribe, () => state.away);
}

export function useCollects(): number {
  return useSyncExternalStore(subscribe, () => state.collects);
}
