import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Image } from 'expo-image';

import {
  canBuyGenerator,
  canPrestige,
  JELLY_BONUS,
  canBuyUpgrade,
  formatHoney,
  formatRate,
  GENERATOR_COUNT,
  honeyPerSecond,
  tapValue,
  UPGRADE_COUNT,
} from '@/game';
import { useAuth } from '@/state/account';
import { sound } from '@/state/sound';
import { DEBUG_MENU } from '@/state/debug';
import { game, useAway, useCollects, useGame } from '@/state/store';
import { Hive } from '@/ui/art/Hive';
import { FaceIdButton, useFaceId } from '@/ui/FaceId';
import { Badge, HoneyDrop, InkButton, T } from '@/ui/kit';
import { art } from '@/ui/art/images';
import { TutorialOverlay, useSpotlightTarget } from '@/ui/Tutorial';
import { RaidLayer, RaidResultBubble } from '@/ui/Raid';
import { Flyers, Guards, HiveSprite, WorldLayer } from '@/ui/World';
import { colors, useLayout } from '@/ui/theme';


export default function HiveScreen() {
  const insets = useSafeAreaInsets();
  const { height, scale, columnWidth } = useLayout();

  const reserved = insets.top + insets.bottom + 270 * scale;
  const hiveSize = Math.max(180, Math.min(columnWidth * 0.74, ((height - reserved) / 1.1) * 0.86));

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 12 * scale, paddingBottom: insets.bottom + 16 * scale }]}>
      <View style={[styles.column, { width: columnWidth }]}>
        <HoneyHeader scale={scale} />
        <View style={styles.stage}>
          <View
            style={[
              styles.sun,
              { width: hiveSize * 1.3, height: hiveSize * 1.3, borderRadius: hiveSize * 0.65 },
            ]}
          />
          <WorldLayer hiveSize={hiveSize} front={false} />
          <HiveButton size={hiveSize} scale={scale} />
          <WorldLayer hiveSize={hiveSize} front />
          <Guards hiveSize={hiveSize} scale={scale} />
          <Flyers hiveSize={hiveSize} scale={scale} />
          <RaidLayer hiveSize={hiveSize} scale={scale} />
          <RaidResultBubble scale={scale} />
        </View>
        <SignedOutFaceId scale={scale} fallback={<TapHint scale={scale} />} />
        <BottomBar scale={scale} />
      </View>
      <SettingsButton top={insets.top + 8} scale={scale} />
      {DEBUG_MENU && <DebugButton top={insets.top + 8} scale={scale} />}
      {/* Inside the screen (not next to the native stack), so VoiceOver can reach it. */}
      <TutorialOverlay />
    </View>
  );
}

/** Signed out on a Face ID device: "Continue with Face ID" right on the hive (no start screen to gate play). */
function SignedOutFaceId({ scale, fallback }: { scale: number; fallback: React.ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();
  const { enrolled } = useFaceId();
  if (!isLoaded || isSignedIn || !enrolled) return <>{fallback}</>;
  return (
    <View style={{ marginBottom: 14 * scale }}>
      <FaceIdButton scale={scale} />
    </View>
  );
}

function SettingsButton({ top, scale }: { top: number; scale: number }) {
  const size = 44 * scale;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Open settings"
      onPress={() => router.push('/settings')}
      style={[styles.settings, { top, width: size, height: size, borderRadius: size / 2 }]}
    >
      <SymbolView name={{ ios: 'gearshape.fill', android: 'settings', web: 'settings' }} size={24 * scale} tintColor={colors.inkSoft} />
    </Pressable>
  );
}

/** Dev and recording builds only (build-time flag, see src/state/debug.ts). */
function DebugButton({ top, scale }: { top: number; scale: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Open debug menu"
      onPress={() => router.push('/debug')}
      style={[styles.debug, { top, width: 44 * scale, height: 44 * scale, borderRadius: 22 * scale }]}
    >
      <T weight="bold" size={13 * scale} color={colors.inkSoft}>
        DBG
      </T>
    </Pressable>
  );
}

function HoneyHeader({ scale }: { scale: number }) {
  // While "While you were away" is up, the counter waits: the away honey lands on Collect.
  const away = useAway();
  const pending = away?.honey ?? 0;
  const honey = useGame((s) => formatHoney(s.honey - pending));
  const hps = useGame((s) => formatRate(honeyPerSecond(s)));
  const collects = useCollects();
  const pop = useSharedValue(1);
  useEffect(() => {
    // The collected honey lands here: bounce the counter.
    if (collects > 0) pop.set(withSequence(withTiming(1.25, { duration: 120 }), withSpring(1, { damping: 5, stiffness: 220 })));
  }, [collects, pop]);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return (
    <View style={styles.header} accessibilityLabel={`${honey} honey, ${hps} per second`}>
      <Animated.View style={[styles.honeyRow, popStyle]}>
        <HoneyDrop size={30 * scale} />
        <T weight="bold" size={52 * scale} style={styles.honeyText}>
          {honey}
        </T>
      </Animated.View>
      <T weight="medium" size={18 * scale} color={colors.inkSoft}>
        {hps} honey per second
      </T>
      <QueenLine scale={scale} />
    </View>
  );
}

/** Royal jelly bonus once there is some, and a crown button when a new queen is possible. */
function QueenLine({ scale }: { scale: number }) {
  const jelly = useGame((s) => s.jelly);
  const ready = useGame(canPrestige);
  if (!jelly && !ready) return null;
  return (
    <View style={[styles.queenRow, { gap: 10 * scale, marginTop: 6 * scale }]}>
      {jelly > 0 && (
        <View style={styles.honeyRow}>
          {art.jelly ? <Image source={art.jelly} style={{ width: 20 * scale, height: 20 * scale }} contentFit="contain" /> : null}
          <T weight="semibold" size={15 * scale} color={colors.inkSoft}>
            {jelly} royal jelly · +{Math.round(jelly * JELLY_BONUS * 100)}%
          </T>
        </View>
      )}
      {ready && (
        <Pressable accessibilityRole="button" accessibilityLabel="New queen ready" onPress={() => router.push('/queen')} style={[styles.queenPill, { paddingHorizontal: 12 * scale, paddingVertical: 5 * scale }]}>
          <SymbolView name={{ ios: 'crown.fill', android: 'crown', web: 'crown' }} size={16 * scale} tintColor={colors.ink} />
          <T weight="bold" size={15 * scale}>
            New queen ready
          </T>
        </Pressable>
      )}
    </View>
  );
}

function TapHint({ scale }: { scale: number }) {
  const perTap = useGame((s) => formatRate(tapValue(s)));
  return (
    <T weight="medium" size={16 * scale} color={colors.inkSoft} style={styles.tapHint}>
      Tap the hive · +{perTap} per tap
    </T>
  );
}

type Float = { id: number; x: number; y: number; text: string };

/**
 * react-native-web waits 50 ms before onPressIn and drops a press released sooner (it only
 * catches up for onPress). Quick taps on the hive must always count, so no delay on the web.
 */
const WEB_NO_PRESS_DELAY = Platform.OS === 'web' ? { delayPressIn: 0 } : {};

function HiveButton({ size, scale }: { size: number; scale: number }) {
  const hiveLayout = useSpotlightTarget('hive');
  const squash = useSharedValue(1);
  const [floats, setFloats] = useState<Float[]>([]);
  const nextId = useRef(0);

  const style = useAnimatedStyle(() => ({
    transform: [{ scaleX: 2 - squash.value }, { scaleY: squash.value }],
  }));

  return (
    <Pressable
      accessibilityRole="button"
      testID="hive"
      accessibilityLabel="Hive. Tap for honey"
      {...WEB_NO_PRESS_DELAY}
      onPressIn={(e) => {
        const gained = game.tap();
        sound.play('tap');
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        squash.set(withSequence(withTiming(0.94, { duration: 50 }), withSpring(1, { damping: 6, stiffness: 300 })));
        const id = nextId.current++;
        const { locationX, locationY } = e.nativeEvent;
        setFloats((f) => [...f.slice(-14), { id, x: locationX, y: locationY, text: `+${formatRate(gained)}` }]);
        setTimeout(() => setFloats((f) => f.filter((x) => x.id !== id)), 900);
      }}
    >
      <Animated.View onLayout={hiveLayout} style={[{ transformOrigin: 'bottom' }, style]}>
        <HiveSprite size={size} fallback={<Hive size={size} />} onGrow={() => sound.play('upgrade')} />
      </Animated.View>
      {floats.map((f) => (
        <FloatingNumber key={f.id} x={f.x} y={f.y} text={f.text} scale={scale} />
      ))}
    </Pressable>
  );
}

function FloatingNumber({ x, y, text, scale }: { x: number; y: number; text: string; scale: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withTiming(1, { duration: 850, easing: Easing.out(Easing.cubic) }));
  }, [p]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - p.value * p.value,
    transform: [{ translateY: -70 * scale * p.value }, { scale: 0.8 + 0.4 * Math.min(p.value * 3, 1) }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[styles.float, { left: x - 40, top: y - 24 * scale }, style]}>
      <T weight="bold" size={26 * scale} style={styles.floatText}>
        {text}
      </T>
    </Animated.View>
  );
}

function BottomBar({ scale }: { scale: number }) {
  const shopLayout = useSpotlightTarget('shop');
  const shopReady = useGame((s) => {
    let n = 0;
    for (let i = 0; i < GENERATOR_COUNT; i++) if (canBuyGenerator(s, i)) n++;
    return n;
  });
  const upgradesReady = useGame((s) => {
    let n = 0;
    for (let i = 0; i < UPGRADE_COUNT; i++) if (canBuyUpgrade(s, i)) n++;
    return n;
  });
  const pad = { paddingVertical: 14 * scale };
  return (
    <View style={[styles.bottom, { gap: 14 * scale }]}>
      <View style={styles.flex} onLayout={shopLayout}>
        <InkButton onPress={() => router.push('/shop')} accessibilityLabel="Open bee shop">
          <View style={pad}>
            <T weight="bold" size={22 * scale}>
              Bee shop
            </T>
          </View>
        </InkButton>
        <Badge count={shopReady} />
      </View>
      <View style={styles.flex}>
        <InkButton onPress={() => router.push('/upgrades')} color={colors.grass} accessibilityLabel="Open upgrades">
          <View style={pad}>
            <T weight="bold" size={22 * scale}>
              Upgrades
            </T>
          </View>
        </InkButton>
        <Badge count={upgradesReady} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper, alignItems: 'center' },
  column: { flex: 1, paddingHorizontal: 20 },
  header: { alignItems: 'center', gap: 2 },
  honeyRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  honeyText: { fontVariant: ['tabular-nums'] },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  sun: { position: 'absolute', backgroundColor: colors.honeyLight, opacity: 0.35 },
  orbitCenter: { position: 'absolute', left: '50%', top: '50%' },
  tapHint: { textAlign: 'center', marginBottom: 16 },
  float: { position: 'absolute', width: 80, alignItems: 'center' },
  floatText: { textShadowColor: colors.white, textShadowRadius: 6 },
  bottom: { flexDirection: 'row' },
  flex: { flex: 1 },
  queenRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' },
  queenPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.honeyLight, borderRadius: 999, borderWidth: 2, borderColor: colors.ink },
  settings: { position: 'absolute', left: 16, alignItems: 'center', justifyContent: 'center' },
  debug: {
    position: 'absolute',
    right: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.inkSoft,
    borderStyle: 'dashed',
  },
});
