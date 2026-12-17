import * as Haptics from 'expo-haptics';
import { ScrollView, StyleSheet, View } from 'react-native';

import { sound } from '@/state/sound';
import {
  activePredators,
  canBuyGenerator,
  canBuyGuard,
  formatHoney,
  formatRate,
  generatorCost,
  generatorRate,
  GENERATORS,
  guardCost,
  guardDefense,
  raidsUnlocked,
} from '@/game';
import { game, useGame } from '@/state/store';
import { GenIcon } from '@/ui/art/GenIcon';
import { HoneyDrop, InkButton, T } from '@/ui/kit';
import { SheetHeader } from '@/ui/SheetHeader';
import { colors, INK_WIDTH, useLayout } from '@/ui/theme';

/** A generator is shown once the one before it is owned; the next one after that is a mystery. */
function visibility(gens: number[], i: number): 'shown' | 'mystery' | 'hidden' {
  if (i === 0 || gens[i] > 0 || gens[i - 1] > 0) return 'shown';
  if (i === 1 || gens[i - 2] > 0) return 'mystery';
  return 'hidden';
}

export default function ShopSheet() {
  const { scale } = useLayout();
  const vis = useGame((s) => GENERATORS.map((_, i) => visibility(s.gens, i)).join(','));
  const states = vis.split(',');
  const guardsShown = useGame(raidsUnlocked);
  return (
    <ScrollView contentContainerStyle={styles.content} style={styles.scroll}>
      <SheetHeader title="Bee shop" scale={scale} />
      {GENERATORS.map((g, i) =>
        states[i] === 'hidden' ? null : states[i] === 'mystery' ? (
          <MysteryRow key={g.id} index={i} scale={scale} />
        ) : (
          <GeneratorRow key={g.id} index={i} scale={scale} />
        ),
      )}
      {guardsShown && <GuardRow scale={scale} />}
    </ScrollView>
  );
}

function GeneratorRow({ index, scale }: { index: number; scale: number }) {
  const g = GENERATORS[index];
  const owned = useGame((s) => s.gens[index]);
  const each = useGame((s) => formatRate(generatorRate(s, index)));
  const cost = useGame((s) => formatHoney(Math.ceil(generatorCost(index, s.gens[index]))));
  const affordable = useGame((s) => canBuyGenerator(s, index));

  return (
    <View style={[styles.row, { paddingVertical: 10 * scale, gap: 12 * scale }]}>
      <GenIcon id={g.id} size={56 * scale} />
      <View style={styles.info}>
        <T weight="semibold" size={19 * scale}>
          {g.name}
        </T>
        <T size={15 * scale} color={colors.inkSoft}>
          {owned} owned · +{each}/s each
        </T>
      </View>
      <InkButton
        disabled={!affordable}
        haptic={false}
        accessibilityLabel={`Buy ${g.name} for ${cost} honey`}
        onPress={() => {
          if (game.buyGenerator(index)) {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            sound.play('buy');
          }
        }}
        style={{ minWidth: 104 * scale }}
      >
        <HoneyDrop size={14 * scale} />
        <T weight="bold" size={18 * scale} color={affordable ? colors.ink : colors.inkSoft}>
          {cost}
        </T>
      </InkButton>
    </View>
  );
}

/** Guard bees: no honey, but they drive off predators (shown once the hive attracts them). */
function GuardRow({ scale }: { scale: number }) {
  const owned = useGame((s) => s.guards);
  const cost = useGame((s) => formatHoney(Math.ceil(guardCost(s.guards))));
  const affordable = useGame(canBuyGuard);
  // "Drives off wasps and hornets" until the first guard, then how often: "41% wasps · 26% hornets".
  const defense = useGame((s) => {
    const list = activePredators(s);
    if (s.guards === 0) return `Drives off ${list.map((p) => p.plural.toLowerCase()).join(' and ')}`;
    return list.map((p) => `${Math.round(guardDefense(s, p.id) * 100)}% ${p.plural.toLowerCase()}`).join(' · ');
  });
  return (
    <View style={[styles.row, styles.guard, { paddingVertical: 10 * scale, gap: 12 * scale, marginTop: 12 * scale }]}>
      <GenIcon id="guard" size={56 * scale} />
      <View style={styles.info}>
        <T weight="semibold" size={19 * scale}>
          Guard bee
        </T>
        <T size={15 * scale} color={colors.inkSoft}>
          {owned > 0 ? `${owned} on watch · ${defense}` : defense}
        </T>
      </View>
      <InkButton
        disabled={!affordable}
        haptic={false}
        accessibilityLabel={`Buy a guard bee for ${cost} honey`}
        onPress={() => {
          if (game.buyGuard()) {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            sound.play('buy');
          }
        }}
        style={{ minWidth: 104 * scale }}
      >
        <HoneyDrop size={14 * scale} />
        <T weight="bold" size={18 * scale} color={affordable ? colors.ink : colors.inkSoft}>
          {cost}
        </T>
      </InkButton>
    </View>
  );
}

function MysteryRow({ index, scale }: { index: number; scale: number }) {
  const cost = formatHoney(GENERATORS[index].baseCost);
  return (
    <View style={[styles.row, styles.mystery, { paddingVertical: 10 * scale, gap: 12 * scale }]}>
      <GenIcon id={GENERATORS[index].id} size={56 * scale} mystery />
      <View style={styles.info}>
        <T weight="semibold" size={19 * scale} color={colors.inkSoft}>
          ???
        </T>
        <T size={15 * scale} color={colors.inkSoft}>
          Something buzzes nearby… ({cost})
        </T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { width: '100%', maxWidth: 720, alignSelf: 'center', padding: 20, paddingTop: 28 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: INK_WIDTH / 2,
    borderBottomColor: colors.paperDeep,
  },
  mystery: { opacity: 0.7 },
  guard: { borderTopWidth: INK_WIDTH / 2, borderTopColor: colors.paperDeep },
  info: { flex: 1, gap: 2 },
});
