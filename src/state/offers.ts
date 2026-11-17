/** One-time offers. Settings like these stay local (never in the save). */
import { getClerkInstance } from '@clerk/expo';
import { router } from 'expo-router';

import { KEYS, storage } from '@/state/storage';

function signedIn() {
  try {
    return !!getClerkInstance().user;
  } catch {
    return false;
  }
}

/** After the player's first offline collect: offer "Keep your hive safe" once, to guests only. */
export function maybeOfferKeepSafe() {
  if (storage.getBoolean(KEYS.keepSafeOffered)) return;
  storage.set(KEYS.keepSafeOffered, true);
  if (signedIn()) return;
  // Let the away modal finish closing; a sheet can't present while a modal is dismissing.
  setTimeout(() => router.push('/keep-safe'), 450);
}

/**
 * "Use Face ID next time?" once per device, after an Apple sign-in, when the device supports it
 * and isn't enrolled yet. Waits until no "While you were away" is up (a sheet can't present over
 * that modal), and closes any open sheet first.
 */
export function shouldOfferFaceId(supported: boolean, enrolled: boolean): boolean {
  if (!supported || enrolled) return false;
  return !storage.getBoolean(KEYS.faceIdOffered);
}

export function offerFaceId() {
  storage.set(KEYS.faceIdOffered, true);
  if (router.canDismiss()) router.dismissAll();
  setTimeout(() => router.push('/face-id'), 500);
}
