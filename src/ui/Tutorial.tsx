/**
 * The first-run tutorial overlay: dark everywhere except a spotlight, the queen bee with one line
 * of text. The spotlight area stays touchable (the four dark blockers around it catch everything
 * else), so the player taps the real hive and the real shop button.
 */
import { Image } from 'expo-image';
import { usePathname } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Mask, Rect, Circle } from 'react-native-svg';

import { tutorial, useTutorialStep, type TutorialStep } from '@/state/tutorial';
import { useAway } from '@/state/store';
import { art } from '@/ui/art/images';
import { InkButton, T } from '@/ui/kit';
import { colors, INK_WIDTH, useLayout } from '@/ui/theme';

type Box = { x: number; y: number; w: number; h: number };
type TargetName = 'hive' | 'shop';

// ---- Targets: components report where they are on screen. ----
const rects: Partial<Record<TargetName, Box>> = {};
const targetListeners = new Set<() => void>();

/**
 * Spotlight target: `onLayout={useSpotlightTarget('hive')}` on the element. Measures the element's
 * window position from the layout event (no ref needed).
 */
export function useSpotlightTarget(name: TargetName) {
  return useCallback(
    (e: LayoutChangeEvent) => {
      // Read the node now: on the web the event's currentTarget is cleared once the handler returns.
      const node = (e.currentTarget ?? (e.nativeEvent as { target?: unknown }).target) as unknown as
        | { measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void; getBoundingClientRect?: () => DOMRect }
        | null;
      const found = (x: number, y: number, w: number, h: number) => {
        if (!w || !h) return;
        rects[name] = { x, y, w, h };
        targetListeners.forEach((l) => l());
      };
      // Wait a frame: layout animations and safe-area padding settle first.
      requestAnimationFrame(() => {
        if (!node) return;
        if (node.measureInWindow) return node.measureInWindow(found);
        const r = node.getBoundingClientRect?.(); // web: a DOM node
        if (r) found(r.left, r.top, r.width, r.height);
      });
    },
    [name],
  );
}

function useTarget(name: TargetName | null): Box | null {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    targetListeners.add(l);
    return () => void targetListeners.delete(l);
  }, []);
  return name ? (rects[name] ?? null) : null;
}

// ---- Copy per step. ----
const COPY: Record<Exclude<TutorialStep, 'done'>, { text: string; target: TargetName | null; pose: 'point' | 'cheer' }> = {
  tap: { text: 'Welcome to your hive! Tap it to make honey.', target: 'hive', pose: 'point' },
  shop: { text: 'You can afford a worker bee. Open the Bee shop!', target: 'shop', pose: 'point' },
  away: { text: 'Your bees make honey even while you are away. Come back later and collect it!', target: null, pose: 'cheer' },
};

export function TutorialOverlay() {
  const step = useTutorialStep();
  const away = useAway();
  const pathname = usePathname();
  const { width, height, scale } = useLayout();
  const insets = useSafeAreaInsets();
  const copy = step === 'done' ? null : COPY[step];
  const target = useTarget(copy?.target ?? null);

  const pulse = useSharedValue(1);
  useEffect(() => {
    pulse.set(withRepeat(withSequence(withTiming(1.06, { duration: 700 }), withTiming(1, { duration: 700 })), -1));
  }, [pulse]);
  const ringStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));

  // Only on the hive screen, and never on top of "While you were away".
  if (!copy || away || pathname !== '/') return null;
  if (copy.target && !target) return null;

  const pad = 14 * scale;
  const hole = target ? { x: target.x - pad, y: target.y - pad, w: target.w + pad * 2, h: target.h + pad * 2 } : null;
  const round = copy.target === 'hive';
  const cx = hole ? hole.x + hole.w / 2 : 0;
  const cy = hole ? hole.y + hole.h / 2 : 0;
  const r = hole ? Math.max(hole.w, hole.h) / 2 : 0;

  // The guide sits on the side of the screen away from the spotlight.
  const guideTop = !hole || cy > height / 2;
  const queen = copy.pose === 'cheer' ? art.queenCheer : art.queenPoint;
  const queenSize = 120 * Math.min(scale, 1.4);

  return (
    <Animated.View entering={FadeIn.duration(300)} exiting={FadeOut.duration(250)} style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <Mask id="spot">
            <Rect x={0} y={0} width={width} height={height} fill="white" />
            {hole &&
              (round ? (
                <Circle cx={cx} cy={cy} r={r} fill="black" />
              ) : (
                <Rect x={hole.x} y={hole.y} width={hole.w} height={hole.h} rx={22 * scale} fill="black" />
              ))}
          </Mask>
        </Defs>
        <Rect x={0} y={0} width={width} height={height} fill="rgba(40,26,16,0.72)" mask="url(#spot)" />
      </Svg>

      {/* Blockers around the hole: everything dark is not touchable, the spotlight is. */}
      {hole ? (
        <>
          <View style={[styles.block, { left: 0, top: 0, width, height: Math.max(hole.y, 0) }]} />
          <View style={[styles.block, { left: 0, top: hole.y + hole.h, width, height: Math.max(height - hole.y - hole.h, 0) }]} />
          <View style={[styles.block, { left: 0, top: hole.y, width: Math.max(hole.x, 0), height: hole.h }]} />
          <View style={[styles.block, { left: hole.x + hole.w, top: hole.y, width: Math.max(width - hole.x - hole.w, 0), height: hole.h }]} />
          <Animated.View
            pointerEvents="none"
            style={[
              styles.ring,
              round
                ? { left: cx - r, top: cy - r, width: r * 2, height: r * 2, borderRadius: r }
                : { left: hole.x, top: hole.y, width: hole.w, height: hole.h, borderRadius: 22 * scale },
              ringStyle,
            ]}
          />
        </>
      ) : (
        <View style={[styles.block, StyleSheet.absoluteFill]} />
      )}

      <View
        pointerEvents="box-none"
        style={[
          styles.guide,
          { gap: 12 * scale, paddingHorizontal: 20 },
          guideTop ? { top: insets.top + 70 * scale } : { bottom: insets.bottom + 40 * scale },
          !hole && { top: height * 0.3 },
        ]}
      >
        {queen && <Image source={queen} style={{ width: queenSize, height: queenSize }} contentFit="contain" />}
        <View style={[styles.bubble, { padding: 16 * scale, maxWidth: 480 * Math.min(scale, 1.3) }]}>
          <T weight="semibold" size={19 * scale} style={styles.center} accessibilityLiveRegion="polite">
            {copy.text}
          </T>
          {step !== 'away' && (
            <Pressable accessibilityRole="button" accessibilityLabel="Skip tips" onPress={() => tutorial.finish()} hitSlop={10} style={{ marginTop: 10 * scale }}>
              <T weight="semibold" size={15 * scale} color={colors.inkSoft} style={styles.center}>
                Skip tips
              </T>
            </Pressable>
          )}
          {step === 'away' && (
            <InkButton onPress={() => tutorial.finish()} accessibilityLabel="Got it" style={{ marginTop: 14 * scale }}>
              <View style={[styles.btn, { paddingVertical: 10 * scale }]}>
                <T weight="bold" size={18 * scale}>
                  Got it
                </T>
              </View>
            </InkButton>
          )}
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  block: { position: 'absolute', backgroundColor: 'transparent' },
  ring: { position: 'absolute', borderWidth: 3, borderColor: colors.honeyLight },
  guide: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  bubble: { backgroundColor: colors.card, borderRadius: 22, borderWidth: INK_WIDTH, borderColor: colors.ink },
  center: { textAlign: 'center' },
  btn: { alignItems: 'center' },
});
