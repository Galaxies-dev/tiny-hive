/**
 * "While you were away": the most important moment in the game. The number counts up with haptic
 * ticks, then Collect sends the honey flying to the counter. (Sound comes with the Epidemic Sound
 * pass in milestone 6.)
 */
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { sound } from '@/state/sound';
import { formatDuration, formatHoney, type OfflineResult } from '@/game';
import { maybeOfferKeepSafe } from '@/state/offers';
import { game, useAway } from '@/state/store';
import { Bee } from '@/ui/art/Bee';
import { Hive } from '@/ui/art/Hive';
import { art } from '@/ui/art/images';
import { HiveSprite } from '@/ui/World';
import { HoneyDrop, InkButton, T } from '@/ui/kit';
import { colors, INK_WIDTH, useLayout } from '@/ui/theme';

const DROPS = 12;

/** How long a native sheet takes to slide away before the modal can be presented. */
const SHEET_DISMISS_MS = 500;

export function AwayOverlay() {
  const away = useAway();
  // Keep the last result on screen while the overlay animates out.
  const [shown, setShown] = useState<OfflineResult | null>(null);

  useEffect(() => {
    if (!away) return;
    // A modal can't be presented over an open native sheet (shop, upgrades, debug): it silently
    // never appears. Coming back always lands on the hive anyway, so close the sheets first.
    const sheetOpen = router.canDismiss();
    if (sheetOpen) router.dismissAll();
    const id = setTimeout(() => setShown(away), sheetOpen ? SHEET_DISMISS_MS : 0);
    return () => clearTimeout(id);
  }, [away]);

  if (!shown) return null;
  return (
    <AwayCard
      key={`${shown.seconds}-${shown.honey}`}
      result={shown}
      onGone={() => {
        setShown(null);
        maybeOfferKeepSafe();
      }}
    />
  );
}

function AwayCard({ result, onGone }: { result: OfflineResult; onGone: () => void }) {
  const { scale, width, height } = useLayout();
  const insets = useSafeAreaInsets();
  const [value, setValue] = useState(0);
  const [counted, setCounted] = useState(false);
  const [collecting, setCollecting] = useState(false);
  const skip = useRef(false);

  const backdrop = useSharedValue(0);
  const card = useSharedValue(0);

  // Count up, with a haptic tick every few frames, then a success buzz.
  useEffect(() => {
    backdrop.set(withTiming(1, { duration: 350 }));
    card.set(withDelay(150, withSpring(1, { damping: 13, stiffness: 140 })));
    const magnitude = Math.log10(Math.max(result.honey, 1));
    const duration = 1300 + Math.min(magnitude, 8) * 160;
    const start = Date.now() + 550; // let the card land first
    let lastTick = 0;
    let raf = 0;
    const step = () => {
      const now = Date.now();
      const p = skip.current ? 1 : Math.min(Math.max((now - start) / duration, 0), 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(result.honey * eased);
      if (p > 0 && p < 1 && now - lastTick > 70) {
        lastTick = now;
        Haptics.selectionAsync();
        sound.play('tick');
      }
      if (p < 1) raf = requestAnimationFrame(step);
      else {
        setCounted(true);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [result, backdrop, card]);

  const collect = () => {
    if (collecting) return;
    setCollecting(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    sound.play('collect');
    card.set(withDelay(250, withTiming(0, { duration: 260, easing: Easing.in(Easing.back(1.5)) })));
    backdrop.set(withDelay(450, withTiming(0, { duration: 300 })));
    setTimeout(() => game.collect(), 650);
    setTimeout(() => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      onGone();
    }, 900);
  };

  const backdropStyle = useAnimatedStyle(() => ({ opacity: backdrop.value }));
  const cardStyle = useAnimatedStyle(() => ({
    opacity: Math.min(card.value * 1.5, 1),
    transform: [{ translateY: (1 - card.value) * 80 }, { scale: 0.85 + 0.15 * card.value }],
  }));

  const cardWidth = Math.min(width - 40, 520 * Math.min(scale, 1.25));
  const hiveSize = 130 * scale;

  // A real modal: above native sheets, and in the accessibility tree (VoiceOver can reach Collect).
  // A plain overlay View next to the native stack was invisible to accessibility.
  return (
    <Modal transparent visible animationType="none" supportedOrientations={['portrait', 'portrait-upside-down']}>
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none" accessibilityViewIsModal>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, backdropStyle]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => (counted ? undefined : (skip.current = true))}
            accessible={false}
          />
        </Animated.View>
        <View
          style={[styles.center, { paddingTop: insets.top, paddingBottom: insets.bottom }]}
          pointerEvents="box-none"
        >
          <Animated.View style={[styles.card, { width: cardWidth, padding: 24 * scale, gap: 10 * scale }, cardStyle]}>
            <View
              style={{
                width: hiveSize * 1.6,
                height: hiveSize * 1.15,
                alignItems: 'center',
              }}
            >
              <HiveSprite size={hiveSize * 1.3} fallback={<Hive size={hiveSize} />} />
              <BobbingBee size={28 * scale} x={-hiveSize * 0.62} y={hiveSize * 0.18} delay={0} />
              <BobbingBee size={24 * scale} x={hiveSize * 0.58} y={hiveSize * 0.05} delay={300} flip />
            </View>
            <T weight="bold" size={30 * scale} style={styles.centerText}>
              While you were away
            </T>
            <T size={18 * scale} color={colors.inkSoft} style={styles.centerText}>
              Your bees worked for {formatDuration(result.seconds)}
            </T>
            <View style={[styles.amount, { gap: 12 * scale, marginVertical: 8 * scale }]}>
              <HoneyDrop size={34 * scale} />
              <T
                weight="bold"
                size={56 * scale}
                style={styles.amountText}
                accessibilityLabel={`${formatHoney(result.honey)} honey`}
              >
                {formatHoney(value)}
              </T>
            </View>
            {result.stolen > 0 && (
              <T size={15 * scale} color={colors.inkSoft} style={styles.centerText}>
                Raiders carried off {formatHoney(result.stolen)}. Guard bees keep more of it safe.
              </T>
            )}
            {result.capped && (
              <T size={15 * scale} color={colors.inkSoft} style={styles.centerText}>
                The hive is full after 12 hours. Come back sooner for more!
              </T>
            )}
            <View
              style={{
                height: 70 * scale,
                alignSelf: 'stretch',
                justifyContent: 'center',
                alignItems: 'center',
              }}
            >
              {counted && (
                <Animated.View entering={ZoomIn.springify().damping(18).stiffness(220)} exiting={FadeOut}>
                  <PulsingCollect scale={scale} onPress={collect} />
                </Animated.View>
              )}
            </View>
          </Animated.View>
        </View>
        {collecting && <DropBurst width={width} height={height} topInset={insets.top} scale={scale} />}
      </View>
    </Modal>
  );
}

function PulsingCollect({ scale, onPress }: { scale: number; onPress: () => void }) {
  const pulse = useSharedValue(1);
  useEffect(() => {
    pulse.set(withRepeat(withSequence(withTiming(1.04, { duration: 600 }), withTiming(1, { duration: 600 })), -1));
  }, [pulse]);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));
  return (
    <Animated.View style={style}>
      <InkButton onPress={onPress} haptic={false} accessibilityLabel="Collect honey">
        <View style={{ paddingVertical: 10 * scale, paddingHorizontal: 30 * scale }}>
          <T weight="bold" size={26 * scale}>
            Collect
          </T>
        </View>
      </InkButton>
    </Animated.View>
  );
}

function BobbingBee({
  size,
  x,
  y,
  delay,
  flip = false,
}: {
  size: number;
  x: number;
  y: number;
  delay: number;
  flip?: boolean;
}) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(delay, withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.sin) }), -1, true)));
  }, [t, delay]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x }, { translateY: y - t.value * 10 }, { scaleX: flip ? -1 : 1 }],
  }));
  return (
    <Animated.View style={[styles.bee, style]}>
      {art.beeWorker ? <Image source={art.beeWorker} style={{ width: size * 1.3, height: size * 1.3 }} contentFit="contain" /> : <Bee size={size} />}
    </Animated.View>
  );
}

/** Honey drops fly from the card up to the honey counter. */
function DropBurst({
  width,
  height,
  topInset,
  scale,
}: {
  width: number;
  height: number;
  topInset: number;
  scale: number;
}) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Array.from({ length: DROPS }, (_, i) => (
        <FlyingDrop key={i} i={i} width={width} height={height} topInset={topInset} scale={scale} />
      ))}
    </View>
  );
}

function FlyingDrop({
  i,
  width,
  height,
  topInset,
  scale,
}: {
  i: number;
  width: number;
  height: number;
  topInset: number;
  scale: number;
}) {
  const p = useSharedValue(0);
  const spreadX = ((i * 73) % 100) / 100 - 0.5; // -0.5..0.5, deterministic
  const spreadY = ((i * 41) % 100) / 100;
  useEffect(() => {
    p.set(withDelay(i * 35, withTiming(1, { duration: 650, easing: Easing.in(Easing.quad) })));
  }, [p, i]);
  const startX = width / 2 + spreadX * 220 * scale;
  const startY = height * 0.55 + spreadY * 60 * scale;
  const endX = width / 2;
  const endY = topInset + 40 * scale;
  const style = useAnimatedStyle(() => {
    const v = p.value;
    // Arc: drift outwards first, then pull into the counter.
    const x = startX + (endX - startX) * v + Math.sin(v * Math.PI) * spreadX * 120;
    const y = startY + (endY - startY) * v;
    return {
      opacity: v < 0.92 ? 1 : (1 - v) * 12,
      transform: [{ translateX: x }, { translateY: y }, { scale: 1.3 - 0.6 * v }],
    };
  });
  return (
    <Animated.View entering={FadeIn.duration(80)} style={[styles.drop, style]}>
      <HoneyDrop size={26 * scale} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(43, 30, 20, 0.72)' },
  center: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerText: { textAlign: 'center' },
  card: {
    backgroundColor: colors.paper,
    borderRadius: 32,
    borderWidth: INK_WIDTH,
    borderColor: colors.ink,
    alignItems: 'center',
  },
  amount: { flexDirection: 'row', alignItems: 'center' },
  amountText: { fontVariant: ['tabular-nums'] },
  bee: { position: 'absolute', left: '50%', top: 0 },
  drop: { position: 'absolute', left: 0, top: 0 },
});
