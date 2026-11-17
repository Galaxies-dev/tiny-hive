/**
 * Face ID sign-in with Clerk's biometric credentials (milestone 5). A device-bound key is created
 * on enrolment (after a normal Apple sign-in, session active); signing in later needs only Face ID.
 * The iOS Simulator can't create the keys: test on a physical iPhone.
 *
 * Never use useLocalCredentials (deprecated, password only) or expo-local-authentication (can't
 * create a Clerk session).
 */
import { useBiometricCredentials } from '@clerk/expo/biometrics';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Platform, StyleSheet, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { cloud } from '@/state/cloud';
import { InkButton, T } from '@/ui/kit';
import { colors } from '@/ui/theme';

export type FaceIdState = {
  /** Checked at least once. */
  ready: boolean;
  /** The device can do biometrics with Clerk (Native API on, Face ID set up, iOS). */
  supported: boolean;
  /** This installation has a working credential: "Continue with Face ID" can be shown. */
  enrolled: boolean;
  /** What the device calls it: Face ID on iPhone, Touch ID on most iPads. */
  name: 'Face ID' | 'Touch ID';
  /** SF Symbol for it. */
  symbol: 'faceid' | 'touchid';
};

const UNSUPPORTED = new Set(['environment_unavailable', 'native_api_disabled', 'feature_disabled', 'unsupported_platform', 'biometric_authentication_unavailable']);

/** Shared across components so the hive, settings and the offer agree. */
let shared: FaceIdState = { ready: false, supported: false, enrolled: false, name: 'Face ID', symbol: 'faceid' };

/** Only reads the biometry type for the wording. Signing in always goes through Clerk. */
async function biometryKind(): Promise<Pick<FaceIdState, 'name' | 'symbol'>> {
  try {
    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
    if (!types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION) && types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
      return { name: 'Touch ID', symbol: 'touchid' };
    }
  } catch {
    // Keep the default.
  }
  return { name: 'Face ID', symbol: 'faceid' };
}
const listeners = new Set<(s: FaceIdState) => void>();
function publish(next: FaceIdState) {
  shared = next;
  for (const l of listeners) l(next);
}

export function useFaceId() {
  const bio = useBiometricCredentials();
  const [state, setState] = useState(shared);

  useEffect(() => {
    listeners.add(setState);
    return () => void listeners.delete(setState);
  }, []);

  const refresh = useCallback(async () => {
    if (Platform.OS !== 'ios') return publish({ ...shared, ready: true, supported: false, enrolled: false });
    const kind = await biometryKind();
    try {
      const a = await bio.getAvailability();
      const reason = a.unavailableReason ?? '';
      publish({ ...kind, ready: true, supported: a.isAvailable || !UNSUPPORTED.has(reason), enrolled: a.isAvailable });
    } catch (e) {
      console.warn('[faceid] availability failed', e);
      publish({ ...kind, ready: true, supported: false, enrolled: false });
    }
  }, [bio]);

  useEffect(() => {
    if (!shared.ready) refresh();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);

  /** Enrol this device. Needs an active session (call right after a normal sign-in). */
  const enroll = useCallback(async () => {
    await bio.enroll({ name: 'Tiny Hive', reason: `Use ${shared.name} to sign back in to your hive.` });
    console.log('[faceid] enrolled');
    await refresh();
  }, [bio, refresh]);

  /** Revokes this device's credential with Clerk (not only the local key). */
  const revoke = useCallback(async () => {
    await bio.revokeCurrentDeviceCredential();
    console.log('[faceid] revoked');
    await refresh();
  }, [bio, refresh]);

  /** Returns true when a session is active afterwards. */
  const signIn = useCallback(async (): Promise<boolean> => {
    cloud.beginSignIn();
    try {
      const result = await bio.signIn({ reason: 'Sign back in to your hive.' });
      if (result.status === 'complete' && result.createdSessionId) {
        await result.setActive({ session: result.createdSessionId });
        console.log('[faceid] signed in');
        return true;
      }
      cloud.cancelSignIn();
      console.warn('[faceid] sign-in not complete', result.status);
      return false;
    } catch (e) {
      cloud.cancelSignIn();
      console.warn('[faceid] sign-in failed', e);
      // A credential removed in Clerk clears its local state in the SDK: re-check.
      await refresh();
      throw e;
    }
  }, [bio, refresh]);

  return { ...state, refresh, enroll, revoke, signIn };
}

/** "Continue with Face ID" (or Touch ID): only rendered when signed out on an enrolled device. */
export function FaceIdButton({ scale, onSignedIn }: { scale: number; onSignedIn?: () => void }) {
  const { enrolled, signIn, name, symbol } = useFaceId();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!enrolled) return null;

  const press = async () => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      if (await signIn()) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        onSignedIn?.();
      }
    } catch (e) {
      const code = (e as { code?: string })?.code ?? '';
      if (!/cancel/i.test(code)) setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <InkButton onPress={press} color={colors.honeyLight} accessibilityLabel={`Continue with ${name}`} style={styles.full}>
        <View style={[styles.row, { paddingVertical: 12 * scale, gap: 10 * scale }]}>
          {busy ? (
            <ActivityIndicator color={colors.ink} />
          ) : (
            <SymbolView name={symbol} size={22 * scale} tintColor={colors.ink} />
          )}
          <T weight="bold" size={18 * scale}>
            Continue with {name}
          </T>
        </View>
      </InkButton>
      {failed && (
        <T size={14 * scale} color="#B4452F" style={styles.center}>
          {name} didn&apos;t work. Sign in with Apple instead.
        </T>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8, width: '100%' },
  full: { width: '100%' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
});
