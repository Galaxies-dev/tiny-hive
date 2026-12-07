/**
 * Accounts (Clerk) for the native app. The web build swaps this file for account.web.tsx, a
 * guest-only stand-in, so Clerk never loads in the browser.
 */
import { ClerkProvider, getClerkInstance } from '@clerk/expo';
import { tokenCache } from '@clerk/expo/token-cache';
import type { ReactNode } from 'react';

export { useAuth, useUser } from '@clerk/expo';

/** Sign-in, cloud save and Face ID exist on this platform. */
export const ACCOUNTS = true;

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;
if (!publishableKey) throw new Error('Add EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY to .env');

export function AccountProvider({ children }: { children: ReactNode }) {
  return (
    <ClerkProvider publishableKey={publishableKey!} tokenCache={tokenCache}>
      {children}
    </ClerkProvider>
  );
}

/** A session is active right now (outside React). */
export function isSignedIn(): boolean {
  try {
    return !!getClerkInstance().user;
  } catch {
    return false;
  }
}
