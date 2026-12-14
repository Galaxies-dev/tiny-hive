/**
 * Web build: always a guest with a local save (localStorage). No Clerk, no sign-in, no cloud
 * save, no Face ID. Same exports as account.tsx.
 */
import type { ReactNode } from 'react';

export const ACCOUNTS = false;

const GUEST_AUTH = { isLoaded: true, isSignedIn: false, userId: null } as const;
const GUEST_USER = { isLoaded: true, isSignedIn: false, user: null } as const;

export function useAuth() {
  return GUEST_AUTH;
}

export function useUser() {
  return GUEST_USER;
}

export function AccountProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

export function isSignedIn(): boolean {
  return false;
}
