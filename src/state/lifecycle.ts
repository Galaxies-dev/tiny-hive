import { useAuth } from '@/state/account';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { cloud } from '@/state/cloud';
import { game } from '@/state/store';

const TICK_MS = 100;

/** Live production while the app is open (real time, small steps). */
export function useGameLoop() {
  useEffect(() => {
    let last = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      game.advance((now - last) / 1000);
      last = now;
    }, TICK_MS);
    return () => clearInterval(id);
  }, []);
}

/**
 * Save when the app goes to the background; pay offline earnings on cold start and when it comes
 * back from the background. An inactive → active blip (Control Center, a system alert) is not a
 * return and pays nothing extra: the live loop already covered it.
 */
export function useAppLifecycle() {
  useEffect(() => {
    game.resume(); // cold start
    let wasBackground = false;
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'background') {
        wasBackground = true;
        game.suspend();
        cloud.onBackground();
      } else if (next === 'active' && wasBackground) {
        wasBackground = false;
        game.resume();
        cloud.onForeground();
      }
    });
    return () => sub.remove();
  }, []);
}

/**
 * Reads the cloud save whenever a session becomes active: a stored session on cold start, or a
 * fresh sign-in. Must be rendered inside ClerkProvider. Guests are never waited for.
 */
export function useCloudSession() {
  const { isLoaded, userId } = useAuth();
  const previous = useRef<string | null>(null);
  useEffect(() => {
    if (!isLoaded) return;
    if (userId) cloud.onSignedIn();
    else if (previous.current) cloud.onSessionEnded();
    previous.current = userId ?? null;
  }, [isLoaded, userId]);
}
