/**
 * Sound effects (made by tools/gen-sounds.mjs). Respects the silent switch and mixes with the
 * player's music. On/off is a local setting, never in the save.
 */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useSyncExternalStore } from 'react';

import { KEYS, storage } from '@/state/storage';

const SOURCES = {
  tap: require('../../assets/sounds/tap.wav'),
  tick: require('../../assets/sounds/tick.wav'),
  buy: require('../../assets/sounds/buy.wav'),
  upgrade: require('../../assets/sounds/upgrade.wav'),
  collect: require('../../assets/sounds/collect.wav'),
  queen: require('../../assets/sounds/queen.wav'),
} as const;

export type SoundName = keyof typeof SOURCES;

/** Fast repeating sounds get a few players, so taps can overlap instead of cutting each other off. */
const POOL: Record<SoundName, number> = { tap: 4, tick: 3, buy: 2, upgrade: 1, collect: 1, queen: 1 };
const VOLUME: Record<SoundName, number> = { tap: 0.45, tick: 0.25, buy: 0.7, upgrade: 0.7, collect: 0.9, queen: 0.9 };

let players: Partial<Record<SoundName, AudioPlayer[]>> | null = null;
const next: Partial<Record<SoundName, number>> = {};
let enabled = storage.getBoolean(KEYS.soundOn) ?? true;
const listeners = new Set<() => void>();

function init() {
  if (players) return players;
  setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => undefined);
  players = {};
  for (const name of Object.keys(SOURCES) as SoundName[]) {
    players[name] = Array.from({ length: POOL[name] }, () => {
      const p = createAudioPlayer(SOURCES[name]);
      p.volume = VOLUME[name];
      return p;
    });
  }
  return players;
}

export const sound = {
  play(name: SoundName) {
    if (!enabled) return;
    try {
      const pool = init()[name]!;
      const i = (next[name] ?? 0) % pool.length;
      next[name] = i + 1;
      const p = pool[i]!;
      p.seekTo(0);
      p.play();
    } catch {
      // Sound is decoration: never let it break play.
    }
  },
  enabled: () => enabled,
  setEnabled(on: boolean) {
    enabled = on;
    storage.set(KEYS.soundOn, on);
    for (const l of listeners) l();
  },
};

export function useSoundEnabled(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => enabled,
  );
}
