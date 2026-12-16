import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import * as Haptics from './haptics.web';

const expo = vi.hoisted(() => ({
  selectionAsync: vi.fn(async () => undefined),
  impactAsync: vi.fn(async () => undefined),
  notificationAsync: vi.fn(async () => undefined),
  ImpactFeedbackStyle: { Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success' },
}));
vi.mock('expo-haptics', () => expo);

async function playAll() {
  await Haptics.selectionAsync();
  await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
}

describe('web haptics', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ['before the first tap', { userActivation: { hasBeenActive: false } }],
    ['in a browser without userActivation', {}],
  ])('stays quiet %s', async (_name, navigator) => {
    vi.stubGlobal('navigator', navigator);
    await playAll();
    expect(expo.selectionAsync).not.toHaveBeenCalled();
    expect(expo.impactAsync).not.toHaveBeenCalled();
    expect(expo.notificationAsync).not.toHaveBeenCalled();
  });

  it('passes calls through once the player has tapped', async () => {
    const userActivation = { hasBeenActive: false };
    vi.stubGlobal('navigator', { userActivation });
    await playAll();
    userActivation.hasBeenActive = true;
    await playAll();
    expect(expo.selectionAsync).toHaveBeenCalledTimes(1);
    expect(expo.impactAsync).toHaveBeenCalledExactlyOnceWith('heavy');
    expect(expo.notificationAsync).toHaveBeenCalledExactlyOnceWith('success');
  });
});
