/**
 * The little island world around the hive (milestone 6). What to show comes from world() in the
 * game module; this file only places the sprites. Ground sprites sit in fixed slots so they never
 * jump around; items behind the hive are drawn before it, items in front after it, and none of
 * them catch touches (the hive stays tappable).
 */
import { Image } from 'expo-image';
import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming, ZoomIn } from 'react-native-reanimated';

import { world, type World } from '@/game';
import { useGame } from '@/state/store';
import { art } from '@/ui/art/images';
import { Bee } from '@/ui/art/Bee';
import { GuardBee } from '@/ui/art/Predators';
import { colors, INK_WIDTH, useLayout } from '@/ui/theme';

type Art = (typeof art)['queenPoint'];
/** x: -1..1 across the column (sprite kept inside), y: offset from the hive's center in hive sizes. */
type Slot = { x: number; y: number };
type Sprite = { key: string; src: Art; size: number; slot: Slot; flip?: boolean };

const FLOWER_SLOTS: Slot[] = [
  { x: -0.62, y: 0.4 },
  { x: 0.66, y: 0.43 },
  { x: -0.38, y: 0.5 },
  { x: 0.4, y: 0.52 },
  { x: -0.86, y: 0.47 },
];
const KEEPER_SLOTS: Slot[] = [
  { x: 0.82, y: 0.3 },
  { x: -0.9, y: 0.28 },
];
const TRUCK_SLOT: Slot = { x: -0.72, y: 0.6 };
/** Per generator, the slot of its 1st, 2nd and 3rd decoration. */
const DECO_SLOTS: Slot[][] = [
  [{ x: -0.5, y: 0.31 }, { x: 0.94, y: 0.52 }, { x: -1, y: 0.58 }], // water dish
  [{ x: 0.5, y: 0.31 }, { x: -0.18, y: 0.62 }, { x: 0.22, y: 0.64 }], // clover
  [{ x: -0.78, y: 0.14 }, { x: 0.78, y: 0.12 }, { x: -0.98, y: 0.16 }], // sunflowers
  [{ x: 0.62, y: 0.6 }, { x: -0.56, y: 0.64 }, { x: 1, y: 0.3 }], // lavender
  [{ x: -0.98, y: 0.34 }, { x: 0.98, y: 0.2 }, { x: -1, y: 0.7 }], // shed
  [{ x: 0.98, y: 0.44 }, { x: 1, y: 0.72 }, { x: -0.62, y: 0.2 }], // market stall
];
/** Size of each kind, as a fraction of the hive size. */
const SIZE = { flower: 0.18, keeper: 0.32, truck: 0.34, deco: [0.15, 0.17, 0.26, 0.19, 0.27, 0.25] };
/** The 2nd and 3rd copy of a decoration are a bit smaller, so a fully upgraded island doesn't pile up. */
const COPY_SCALE = [1, 0.82, 0.68];
/** Sprites with y below this stand behind the hive. */
const FRONT_Y = 0.36;

function sprites(w: World): Sprite[] {
  const out: Sprite[] = [];
  for (let i = 0; i < w.ground.flower; i++) out.push({ key: `flower${i}`, src: art.flowerPatch, size: SIZE.flower, slot: FLOWER_SLOTS[i]!, flip: i % 2 === 1 });
  for (let i = 0; i < w.ground.beekeeper; i++) out.push({ key: `keeper${i}`, src: art.beekeeper, size: SIZE.keeper, slot: KEEPER_SLOTS[i]!, flip: KEEPER_SLOTS[i]!.x > 0 });
  if (w.ground.truck > 0) out.push({ key: 'truck', src: art.honeyTruck, size: SIZE.truck, slot: TRUCK_SLOT });
  w.deco.forEach((tiers, gen) => {
    for (let t = 0; t < tiers; t++) out.push({ key: `deco${gen}-${t}`, src: art.deco[gen] ?? null, size: SIZE.deco[gen]! * COPY_SCALE[t]!, slot: DECO_SLOTS[gen]![t]!, flip: t === 1 });
  });
  return out.filter((s) => s.src);
}

/** One layer of the island: `front` false = behind the hive, true = in front of it. */
export function WorldLayer({ hiveSize, front }: { hiveSize: number; front: boolean }) {
  const { columnWidth } = useLayout();
  const key = useGame((s) => JSON.stringify(world(s)));
  const all = useMemo(() => sprites(JSON.parse(key) as World), [key]);
  const list = all.filter((s) => (s.slot.y >= FRONT_Y) === front).sort((a, b) => a.slot.y - b.slot.y);
  const half = columnWidth / 2 - 20;
  return (
    <View pointerEvents="none" style={styles.center}>
      {!front && all.length > 0 && <Meadow hiveSize={hiveSize} width={columnWidth - 16} />}
      {list.map((s) => {
        const size = s.size * hiveSize;
        const x = s.slot.x * Math.max(half - size / 2, 0);
        const y = s.slot.y * hiveSize;
        return (
          <Animated.View key={s.key} entering={ZoomIn.springify().damping(12)} style={[styles.abs, { left: x - size / 2, top: y - size, width: size, height: size }]}>
            <Image source={s.src!} style={[styles.fill, s.flip && styles.flip]} contentFit="contain" />
          </Animated.View>
        );
      })}
    </View>
  );
}

/** A soft meadow strip under the island, so the ground things stand on something. */
function Meadow({ hiveSize, width }: { hiveSize: number; width: number }) {
  const h = hiveSize * 0.5;
  return <View style={[styles.meadow, { left: -width / 2, top: hiveSize * 0.3, width, height: h, borderRadius: h / 2 }]} />;
}

/** The hive picture for the current stage (falls back to the drawn hive). Pops when it grows. */
export function HiveSprite({ size, fallback, onGrow }: { size: number; fallback: React.ReactNode; onGrow?: () => void }) {
  const stage = useGame((s) => world(s).stage);
  const pop = useSharedValue(1);
  const first = useSharedValue(stage);
  useEffect(() => {
    if (stage === first.value) return;
    first.set(stage);
    pop.set(withSequence(withTiming(0.85, { duration: 120 }), withSpring(1, { damping: 7, stiffness: 180 })));
    onGrow?.();
  }, [stage, first, pop, onGrow]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const src = art.hive[stage - 1];
  // Grows a little with each stage too.
  const grown = size * [0.74, 0.84, 0.95, 1.08][stage - 1]!;
  if (!src) return <>{fallback}</>;
  return (
    <Animated.View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'flex-end' }, style]}>
      <Image source={src} style={{ width: grown, height: grown }} contentFit="contain" />
    </Animated.View>
  );
}

// ---- Guard bees ----

/** Where the guards stand around the hive door: x in hive sizes from the center, facing outwards. */
const GUARD_SLOTS = [
  { x: -0.3, flip: true },
  { x: 0.3, flip: false },
  { x: -0.44, flip: true },
];

/** Up to three guard bees on watch at the foot of the hive. They bob a little, like sentries. */
export function Guards({ hiveSize, scale }: { hiveSize: number; scale: number }) {
  const count = useGame((s) => world(s).guards);
  return (
    <View pointerEvents="none" style={styles.center}>
      {GUARD_SLOTS.slice(0, count).map((slot, i) => (
        <Guard key={i} index={i} x={slot.x * hiveSize} y={hiveSize * 0.46} flip={slot.flip} size={44 * scale} />
      ))}
    </View>
  );
}

function Guard({ index, x, y, flip, size }: { index: number; x: number; y: number; flip: boolean; size: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withRepeat(withSequence(withTiming(1, { duration: 700 + index * 130 }), withTiming(0, { duration: 700 + index * 130 })), -1));
  }, [t, index]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -t.value * 3 }, { scaleX: flip ? -1 : 1 }] }));
  return (
    <Animated.View entering={ZoomIn.springify().damping(12)} style={[styles.abs, { left: x - size / 2, top: y - size, width: size, height: size }, style]}>
      <GuardBee size={size} />
    </Animated.View>
  );
}

// ---- Flyers ----

type FlyerKind = 'worker' | 'forager' | 'bumble';
const FLYER: Record<FlyerKind, { src: () => Art; size: number; speed: number }> = {
  worker: { src: () => art.beeWorker, size: 1, speed: 1 },
  forager: { src: () => art.beeForager, size: 1.15, speed: 0.85 },
  bumble: { src: () => art.beeBumble, size: 1.4, speed: 0.7 },
};

export function Flyers({ hiveSize, scale }: { hiveSize: number; scale: number }) {
  const key = useGame((s) => {
    const f = world(s).flyers;
    return `${f.bumble},${f.forager},${f.worker}`;
  });
  const kinds = useMemo(() => {
    const [b, f, w] = key.split(',').map(Number) as [number, number, number];
    return [...Array<FlyerKind>(b).fill('bumble'), ...Array<FlyerKind>(f).fill('forager'), ...Array<FlyerKind>(w).fill('worker')];
  }, [key]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={styles.orbit}>
        {kinds.map((kind, i) => (
          <Flyer key={`${kind}${i}`} kind={kind} index={i} hiveSize={hiveSize} scale={scale} />
        ))}
      </View>
    </View>
  );
}

function Flyer({ kind, index, hiveSize, scale }: { kind: FlyerKind; index: number; hiveSize: number; scale: number }) {
  const { columnWidth: width } = useLayout();
  const spec = FLYER[kind];
  const t = useSharedValue(0);
  const duration = (6000 + ((index * 1370) % 4000)) / spec.speed;
  const dir = index % 2 === 0 ? 1 : -1;
  const phase = (index * 2.4) % (Math.PI * 2);
  const size = 30 * scale * spec.size;
  const rx = Math.min(hiveSize * (0.56 + ((index * 37) % 14) / 100), width / 2 - size);
  const ry = hiveSize * (0.34 + ((index * 53) % 16) / 100);
  useEffect(() => {
    t.set(withRepeat(withTiming(1, { duration, easing: Easing.linear }), -1));
  }, [t, duration]);
  const style = useAnimatedStyle(() => {
    const a = t.value * Math.PI * 2 * dir + phase;
    const dx = -Math.sin(a) * dir;
    return {
      transform: [
        { translateX: Math.cos(a) * rx - size / 2 },
        { translateY: Math.sin(a) * ry - hiveSize * 0.08 + Math.sin(a * 5) * 6 - size / 2 },
        { scaleX: dx >= 0 ? 1 : -1 },
      ],
    };
  });
  const src = spec.src();
  return (
    <Animated.View entering={ZoomIn} style={[styles.abs, { width: size, height: size }, style]}>
      {src ? <Image source={src} style={styles.fill} contentFit="contain" /> : <Bee size={size} />}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  center: { position: 'absolute', left: '50%', top: '50%' },
  orbit: { position: 'absolute', left: '50%', top: '50%' },
  abs: { position: 'absolute' },
  fill: { width: '100%', height: '100%' },
  flip: { transform: [{ scaleX: -1 }] },
  meadow: { position: 'absolute', backgroundColor: colors.grass, borderWidth: INK_WIDTH, borderColor: colors.grassDeep, opacity: 0.55 },
});
