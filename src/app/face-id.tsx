/** "Use Face ID next time?": offered once per device, after the first Apple sign-in. */
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useFaceId } from '@/ui/FaceId';
import { InkButton, T } from '@/ui/kit';
import { colors, useLayout } from '@/ui/theme';

export default function FaceIdOfferSheet() {
  const { scale } = useLayout();
  const { enroll, name, symbol } = useFaceId();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);

  const yes = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await enroll();
      setDone(true);
      setTimeout(() => router.back(), 1400);
    } catch (e) {
      console.warn('[faceid] enroll failed', e);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.content, { gap: 16 * scale }]}>
      <SymbolView name={symbol} size={72 * scale} tintColor={colors.honeyDeep} />
      <T weight="bold" size={28 * scale} style={styles.center}>
        {done ? `${name} is on` : `Use ${name} next time?`}
      </T>
      <T size={17 * scale} color={colors.inkSoft} style={styles.center}>
        {done
          ? name === 'Face ID'
            ? 'When you come back signed out, just look at your phone.'
            : 'When you come back signed out, just touch the button.'
          : 'If you sign out, you can get back to your hive with a glance instead of signing in again.'}
      </T>
      {failed && (
        <T size={15 * scale} color="#B4452F" style={styles.center}>
          Couldn&apos;t turn on {name}. You can try again in settings.
        </T>
      )}
      {!done && (
        <>
          <InkButton onPress={yes} disabled={busy} accessibilityLabel={`Use ${name}`} style={styles.full}>
            <View style={[styles.btn, { paddingVertical: 12 * scale }]}>
              {busy ? <ActivityIndicator color={colors.ink} /> : <T weight="bold" size={18 * scale}>Use {name}</T>}
            </View>
          </InkButton>
          <InkButton onPress={() => router.back()} color={colors.paperDeep} accessibilityLabel="Not now" style={styles.full}>
            <View style={[styles.btn, { paddingVertical: 12 * scale }]}>
              <T weight="bold" size={18 * scale}>Not now</T>
            </View>
          </InkButton>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 520, alignSelf: 'center', alignItems: 'center', padding: 24, paddingTop: 36 },
  center: { textAlign: 'center' },
  btn: { alignItems: 'center' },
  full: { width: '100%' },
});
