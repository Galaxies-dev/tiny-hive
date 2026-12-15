/**
 * Any URL that isn't a screen (a mistyped or outdated link). Replaces Expo Router's built-in
 * black "Unmatched Route" page, which also linked to a sitemap of every route.
 */
import { router, Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Hive } from '@/ui/art/Hive';
import { InkButton, T } from '@/ui/kit';
import { colors, useLayout } from '@/ui/theme';

export default function NotFoundScreen() {
  const { scale } = useLayout();

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: 'Tiny Hive' }} />
      <View style={[styles.content, { gap: 16 * scale }]}>
        <Hive size={110 * scale} />
        <T weight="bold" size={28 * scale} style={styles.center}>
          No bees here
        </T>
        <T size={17 * scale} color={colors.inkSoft} style={styles.center}>
          This page doesn&apos;t exist. Your hive is right where you left it.
        </T>
        <InkButton onPress={() => router.replace('/')} accessibilityLabel="Back to the hive" style={styles.full}>
          <View style={[styles.btn, { paddingVertical: 12 * scale }]}>
            <T weight="bold" size={18 * scale}>
              Back to the hive
            </T>
          </View>
        </InkButton>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper, justifyContent: 'center' },
  content: { width: '100%', maxWidth: 520, alignSelf: 'center', alignItems: 'center', padding: 24 },
  center: { textAlign: 'center' },
  btn: { alignItems: 'center' },
  full: { width: '100%' },
});
