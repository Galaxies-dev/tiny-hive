/**
 * Sign in with Apple through Clerk's native hook (no browser). Apple's own button, as App Review
 * expects. iOS only; on other platforms it renders nothing.
 */
import { useSignInWithApple } from '@clerk/expo/apple';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';

import { cloud } from '@/state/cloud';
import { T } from '@/ui/kit';
import { colors } from '@/ui/theme';

export function AppleSignInButton({ scale, onSignedIn }: { scale: number; onSignedIn?: () => void }) {
  const { startAppleAuthenticationFlow } = useSignInWithApple();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (Platform.OS !== 'ios') return null;

  const signIn = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    cloud.beginSignIn();
    try {
      const { createdSessionId, setActive } = await startAppleAuthenticationFlow();
      if (createdSessionId && setActive) {
        await setActive({ session: createdSessionId });
        cloud.markAppleSignIn();
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        onSignedIn?.();
      } else {
        cloud.cancelSignIn();
      }
    } catch (e) {
      cloud.cancelSignIn();
      const code = (e as { code?: string })?.code;
      if (code !== 'ERR_REQUEST_CANCELED') {
        console.warn('[auth] Apple sign-in failed', e);
        setError("Couldn't sign in with Apple. Try again in a moment.");
      }
    } finally {
      setBusy(false);
    }
  };

  const height = 52 * Math.min(scale, 1.2);
  return (
    <View style={styles.wrap}>
      <View style={{ height, opacity: busy ? 0.5 : 1 }}>
        <AppleAuthentication.AppleAuthenticationButton
          buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
          buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
          cornerRadius={height / 2}
          style={{ width: '100%', height }}
          onPress={signIn}
        />
        {busy && <ActivityIndicator style={StyleSheet.absoluteFill} color={colors.white} />}
      </View>
      {error && (
        <T size={14 * scale} color="#B4452F" style={styles.center}>
          {error}
        </T>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8, width: '100%' },
  center: { textAlign: 'center' },
});
