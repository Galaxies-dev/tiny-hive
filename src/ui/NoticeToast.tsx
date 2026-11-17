/** Shows the cloud notice (e.g. which save was kept after signing in) on the hive for a few seconds. */
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cloud, useCloudStatus } from '@/state/cloud';
import { T } from '@/ui/kit';
import { colors, INK_WIDTH, useLayout } from '@/ui/theme';

const SHOW_MS = 5000;

export function NoticeToast() {
  const { notice } = useCloudStatus();
  const insets = useSafeAreaInsets();
  const { scale } = useLayout();

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => cloud.clearNotice(), SHOW_MS);
    return () => clearTimeout(id);
  }, [notice]);

  if (!notice) return null;
  return (
    <View pointerEvents="none" style={[styles.wrap, { top: insets.top + 64 * scale }]}>
      <Animated.View entering={FadeInUp} exiting={FadeOutUp} style={[styles.toast, { padding: 12 * scale, paddingHorizontal: 18 * scale }]}>
        <T weight="semibold" size={16 * scale} accessibilityLiveRegion="polite">
          {notice}
        </T>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  toast: { backgroundColor: colors.card, borderRadius: 18, borderWidth: INK_WIDTH, borderColor: colors.ink, maxWidth: 520, marginHorizontal: 20 },
});
