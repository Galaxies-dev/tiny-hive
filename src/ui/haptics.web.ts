/**
 * Web build: browsers block navigator.vibrate until the player has interacted with the page, and
 * log an error for every blocked call. Stay quiet until then ("While you were away" counts up
 * right after loading). A touch only counts once the finger lifts, so the very first press-in on
 * the hive is silent too.
 */
import * as Haptics from 'expo-haptics';

export { ImpactFeedbackStyle, NotificationFeedbackType } from 'expo-haptics';

const interacted = () => typeof navigator !== 'undefined' && navigator.userActivation?.hasBeenActive === true;

export async function selectionAsync(): Promise<void> {
  if (interacted()) await Haptics.selectionAsync();
}

export async function impactAsync(style?: Haptics.ImpactFeedbackStyle): Promise<void> {
  if (interacted()) await Haptics.impactAsync(style);
}

export async function notificationAsync(type?: Haptics.NotificationFeedbackType): Promise<void> {
  if (interacted()) await Haptics.notificationAsync(type);
}
