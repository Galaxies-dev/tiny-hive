/**
 * Live raids on the hive screen: a predator flies in and hovers by the hive. Tap it to shoo it
 * away; if nobody does, it strikes after RAID_WINDOW_S and the guard bees try to drive it off
 * (the rules are in src/game/predators.ts, the timer in src/state/store.ts).
 */
import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeInUp,
  FadeOutUp,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  ZoomOut,
} from 'react-native-reanimated';

import { formatHoney, predator, RAID_WINDOW_S, type RaidOutcome } from '@/game';
import { sound } from '@/state/sound';
import { game, useRaid, useRaidResult, type Raid } from '@/state/store';
import { T } from '@/ui/kit';
import { PredatorArt } from '@/ui/art/Predators';
import { colors, INK_WIDTH, useLayout } from '@/ui/theme';

const RESULT_MS = 3500;
const FLY_IN_MS = 1400;

/** Sits over the hive stage (same center as the hive). Only the predator itself catches touches. */
export function RaidLayer({ hiveSize, scale }: { hiveSize: number; scale: number }) {
  const raid = useRaid();
  return (
    // A full-size layer (not a zero-size anchor), so the predator's touches land inside its parent.
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, styles.center]}>
      {raid && <Raider key={raid.id} raid={raid} hiveSize={hiveSize} scale={scale} />}
    </View>
  );
}

function Raider({ raid, hiveSize, scale }: { raid: Raid; hiveSize: number; scale: number }) {
  const { columnWidth } = useLayout();
  const p = predator(raid.kind);
  const size = (raid.kind === 'bear' ? 84 : raid.kind === 'hornet' ? 72 : 60) * scale;
  // Alternate sides so it doesn't always come from the same place.
  const side = raid.id % 2 === 0 ? 1 : -1;
  const startX = side * (columnWidth / 2 + size);
  const endX = side * Math.min(hiveSize * 0.5, columnWidth / 2 - size * 0.6);
  // Bears come up from the meadow, the flyers hover near the top of the hive.
  const endY = raid.kind === 'bear' ? hiveSize * 0.22 : -hiveSize * 0.22;

  const fly = useSharedValue(0);
  const bob = useSharedValue(0);
  const shake = useSharedValue(0);
  useEffect(() => {
    fly.set(withTiming(1, { duration: FLY_IN_MS, easing: Easing.out(Easing.cubic) }));
    bob.set(withRepeat(withTiming(1, { duration: 500, easing: Easing.inOut(Easing.sin) }), -1, true));
    // The last two seconds it gets restless: a warning that it's about to strike.
    const warnAt = Math.max(RAID_WINDOW_S * 1000 - 2000, FLY_IN_MS);
    shake.set(withDelay(warnAt, withRepeat(withSequence(withTiming(1, { duration: 60 }), withTiming(-1, { duration: 60 })), -1, true)));
  }, [fly, bob, shake]);

  const style = useAnimatedStyle(() => {
    const x = startX + (endX - startX) * fly.value;
    return {
      transform: [
        { translateX: x + shake.value * 3 },
        { translateY: endY - bob.value * 8 },
        // Face the hive.
        { scaleX: side > 0 ? -1 : 1 },
      ],
    };
  });

  return (
    <Animated.View exiting={ZoomOut.duration(220)} style={[styles.abs, { width: size, height: size }, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${p.name} raiding the hive. Tap to shoo it away`}
        hitSlop={24 * scale}
        style={styles.fill}
        onPressIn={() => {
          if (!game.shoo()) return;
          sound.play('tap');
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        }}
        {...(Platform.OS === 'web' ? { delayPressIn: 0 } : {})}
      >
        <PredatorArt kind={raid.kind} size={size} />
      </Pressable>
    </Animated.View>
  );
}

function resultText(o: RaidOutcome): string {
  const p = predator(o.kind);
  const name = p.name.toLowerCase();
  if (o.repelledBy === 'player') return `Shoo! The ${name} flew off.`;
  if (o.repelledBy === 'guards') return `Your guard bees drove off the ${name}!`;
  if (o.killed > 0) return `A ${name} got ${o.killed} worker ${o.killed === 1 ? 'bee' : 'bees'}. Guard bees help!`;
  if (o.stolen > 0) return `A ${name} stole ${formatHoney(o.stolen)} honey. Guard bees help!`;
  return `The ${name} found nothing and left.`;
}

/** How the last raid ended, under the honey counter for a few seconds. */
export function RaidResultBubble({ scale }: { scale: number }) {
  const result = useRaidResult();
  useEffect(() => {
    if (!result) return;
    if (result.repelledBy === 'guards') sound.play('upgrade');
    // Bad news gets a buzz (not on the web: no haptics without a tap there).
    else if (result.repelledBy === null && Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    const id = setTimeout(() => game.clearRaidResult(result.id), RESULT_MS);
    return () => clearTimeout(id);
  }, [result]);
  if (!result) return null;
  const good = result.repelledBy !== null;
  return (
    <View pointerEvents="none" style={styles.bubbleWrap}>
      <Animated.View
        key={result.id}
        entering={FadeInUp}
        exiting={FadeOutUp}
        style={[styles.bubble, { padding: 10 * scale, paddingHorizontal: 16 * scale, backgroundColor: good ? colors.card : '#F8DCD3' }]}
      >
        <T weight="semibold" size={16 * scale} accessibilityLiveRegion="polite" style={styles.centerText}>
          {resultText(result)}
        </T>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  abs: { position: 'absolute' },
  fill: { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' },
  bubbleWrap: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', zIndex: 5 },
  bubble: { borderRadius: 18, borderWidth: INK_WIDTH, borderColor: colors.ink, maxWidth: 520, marginHorizontal: 12 },
  centerText: { textAlign: 'center' },
});
