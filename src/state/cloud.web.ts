/**
 * Web build: no cloud save (the browser plays as a guest, the save stays in localStorage).
 * Same surface as cloud.ts, so shared screens compile; every call is a no-op.
 */
import { useSyncExternalStore } from 'react';

import { initialSyncState, type Save, type SyncState } from '@/game';

export type ReadReason = 'signIn' | 'coldStart' | 'foreground' | 'force';

export type CloudStatus = SyncState & {
  busy: boolean;
  lastReadAt: number | null;
  notice: string | null;
  debugResult: string | null;
  faceIdOfferDue: boolean;
};

const status: CloudStatus = { ...initialSyncState(), busy: false, lastReadAt: null, notice: null, debugResult: null, faceIdOfferDue: false };
const noop = () => undefined;

export const cloud = {
  beginSignIn: noop,
  cancelSignIn: noop,
  markAppleSignIn: noop,
  clearFaceIdOffer: noop,
  onSignedIn: async () => 'not signed in',
  onForeground: noop,
  onBackground: noop,
  onPurchase: (_trigger?: 'purchase' | 'prestige') => undefined,
  signOut: async (_opts?: { force?: boolean }) => false,
  deleteAccount: async () => {
    throw new Error('Accounts are not available on the web');
  },
  onSessionEnded: noop,
  clearNotice: noop,
  forceWrite: async () => undefined,
  forceRead: async () => undefined,
  peek: async (): Promise<Save | null> => null,
};

export function useCloudStatus(): CloudStatus {
  return useSyncExternalStore(
    () => noop,
    () => status,
  );
}
