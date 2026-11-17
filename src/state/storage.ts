/** Local persistence (MMKV). The save is the source of truth during play; settings stay local. */
import { createMMKV } from 'react-native-mmkv';

export const storage = createMMKV({ id: 'tiny-hive' });

export const KEYS = {
  save: 'save',
  /** Debug only: seconds the game clock is skipped ahead of the device clock. */
  clockOffset: 'debug.clockOffset',
  /** Debug only: trust the device clock like milestone 2 would have (see offlineEarningsNaive). */
  naiveClock: 'debug.naiveClock',
  /** Set once "Keep your hive safe" was offered (after the first offline collect). */
  keepSafeOffered: 'offer.keepSafe',
  /** Sound effects on/off (local setting). */
  soundOn: 'settings.sound',
  /** First-run tutorial finished or skipped. */
  tutorialDone: 'tutorial.done',
  /** Set once "Use Face ID next time?" was offered on this device. */
  faceIdOffered: 'offer.faceId',
} as const;
