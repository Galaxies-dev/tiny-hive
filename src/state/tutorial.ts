/**
 * First-run tutorial: a dark overlay with a spotlight and the queen bee as guide (never inline
 * cards that shift the layout). Progress comes from the save, so it can't get stuck:
 *   tap   → spotlight on the hive until the player has enough honey for a worker bee
 *   shop  → spotlight on the Bee shop until the first worker is bought
 *   away  → the queen explains offline earnings, "Got it" ends it
 * Done-state is a local setting (never in the save). Players who already have progress skip it.
 */
import { useSyncExternalStore } from 'react';

import { generatorCost, type Save } from '@/game';
import { KEYS, storage } from '@/state/storage';
import { game, useGame } from '@/state/store';

export type TutorialStep = 'tap' | 'shop' | 'away' | 'done';

// First launch with this version: an existing hive (from before the tutorial existed) skips it.
// Once stored (finished, skipped, or "Show the tutorial again"), the stored value decides.
let done = storage.getBoolean(KEYS.tutorialDone) ?? game.get().life > 50;

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function stepFor(save: Save, isDone: boolean): TutorialStep {
  if (isDone) return 'done';
  if ((save.gens[0] ?? 0) > 0) return 'away';
  if (save.honey >= generatorCost(0, 0)) return 'shop';
  return 'tap';
}

export const tutorial = {
  finish() {
    done = true;
    storage.set(KEYS.tutorialDone, true);
    emit();
  },
  /** Settings → "Show the tutorial again". Starts from the step that fits the current hive. */
  restart() {
    done = false;
    storage.set(KEYS.tutorialDone, false);
    emit();
  },
};

export function useTutorialStep(): TutorialStep {
  const isDone = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => done,
  );
  return useGame((s) => stepFor(s, isDone));
}
