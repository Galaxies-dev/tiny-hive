/**
 * "Keep your hive safe": offered once, after the player's first offline collect, to guests only.
 */
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { cloud, useCloudStatus } from '@/state/cloud';
import { AppleSignInButton } from '@/ui/AppleSignIn';
import { Hive } from '@/ui/art/Hive';
import { InkButton, T } from '@/ui/kit';
import { colors, useLayout } from '@/ui/theme';

export default function KeepSafeSheet() {
  const { scale } = useLayout();
  const { notice } = useCloudStatus();

  return (
    <View style={[styles.content, { gap: 16 * scale }]}>
      <Hive size={110 * scale} />
      <T weight="bold" size={28 * scale} style={styles.center}>
        Keep your hive safe
      </T>
      <T size={17 * scale} color={colors.inkSoft} style={styles.center}>
        Sign in and your bees follow you: a new phone, your iPad, or after reinstalling the game.
      </T>
      {notice ? (
        <T weight="semibold" size={17 * scale} color={colors.grassDeep} style={styles.center}>
          {notice}
        </T>
      ) : (
        <AppleSignInButton scale={scale} onSignedIn={() => setTimeout(() => router.back(), 1600)} />
      )}
      <InkButton
        onPress={() => {
          cloud.clearNotice();
          router.back();
        }}
        color={colors.paperDeep}
        accessibilityLabel={notice ? 'Done' : 'Not now'}
        style={styles.full}
      >
        <View style={[styles.btn, { paddingVertical: 12 * scale }]}>
          <T weight="bold" size={18 * scale}>
            {notice ? 'Done' : 'Not now'}
          </T>
        </View>
      </InkButton>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 520, alignSelf: 'center', alignItems: 'center', padding: 24, paddingTop: 32 },
  center: { textAlign: 'center' },
  btn: { alignItems: 'center' },
  full: { width: '100%' },
});
