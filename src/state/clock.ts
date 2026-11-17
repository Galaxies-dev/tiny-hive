/**
 * The game clock: device time plus a debug offset. The debug menu moves it forward and back to
 * stand in for changing the device date. The game module guards against a moved clock (milestone
 * 4); the debug "naive clock" toggle turns those guards off to show the cheat.
 */
import { KEYS, storage } from '@/state/storage';

let offset = storage.getNumber(KEYS.clockOffset) ?? 0;

export const clock = {
  /** Unix seconds (fractional). */
  now: () => Date.now() / 1000 + offset,
  offset: () => offset,
  /** Moves the game clock (negative = back). Persisted, so it stays moved after a relaunch. */
  skip(seconds: number) {
    offset += seconds;
    storage.set(KEYS.clockOffset, offset);
  },
};

let naive = storage.getBoolean(KEYS.naiveClock) ?? false;

/** Debug toggle: trust the device clock blindly, like milestone 2 would have. */
export const naiveClock = {
  get: () => naive,
  set(on: boolean) {
    naive = on;
    storage.set(KEYS.naiveClock, on);
  },
};
