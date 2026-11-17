import * as Haptics from 'expo-haptics';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  canBuyUpgrade,
  formatHoney,
  GENERATORS,
  hasUpgrade,
  UPGRADE_THRESHOLDS,
  UPGRADE_TIERS,
  upgradeCost,
  upgradeIndex,
} from '@/game';
import { sound } from '@/state/sound';
import { game, useGame } from '@/state/store';
import { GenIcon } from '@/ui/art/GenIcon';
import { HoneyDrop, InkButton, T } from '@/ui/kit';
import { SheetHeader } from '@/ui/SheetHeader';
import { colors, INK_WIDTH, useLayout } from '@/ui/theme';

const TIER_NAMES = ['Sweet nectar', 'Busy wings', 'Royal comb'];

export default function UpgradesSheet() {
  const { scale } = useLayout();
  const ownedKinds = useGame((s) => s.gens.map((n) => (n > 0 ? 1 : 0)).join(''));
  const anyOwned = ownedKinds.includes('1');
  return (
    <ScrollView contentContainerStyle={styles.content} style={styles.scroll}>
      <SheetHeader title="Upgrades" scale={scale} />
      {!anyOwned && (
        <T size={17 * scale} color={colors.inkSoft} style={styles.empty}>
          Buy a few bees first. Every kind of bee has three upgrades, unlocked at 10, 25 and 50 owned.
        </T>
      )}
      {GENERATORS.map((g, i) => (ownedKinds[i] === '1' ? <UpgradeRow key={g.id} gen={i} scale={scale} /> : null))}
    </ScrollView>
  );
}

function UpgradeRow({ gen, scale }: { gen: number; scale: number }) {
  const g = GENERATORS[gen];
  // Next tier not yet bought, or UPGRADE_TIERS when all are done.
  const tier = useGame((s) => {
    for (let t = 0; t < UPGRADE_TIERS; t++) if (!hasUpgrade(s, upgradeIndex(gen, t))) return t;
    return UPGRADE_TIERS;
  });
  const owned = useGame((s) => s.gens[gen]);
  const idx = upgradeIndex(gen, Math.min(tier, UPGRADE_TIERS - 1));
  const affordable = useGame((s) => canBuyUpgrade(s, idx));
  const done = tier >= UPGRADE_TIERS;
  const threshold = UPGRADE_THRESHOLDS[Math.min(tier, UPGRADE_TIERS - 1)];
  const locked = !done && owned < threshold;
  const stars = '★'.repeat(tier) + '☆'.repeat(UPGRADE_TIERS - tier);

  return (
    <View style={[styles.row, { paddingVertical: 10 * scale, gap: 12 * scale }]}>
      <GenIcon id={g.id} size={56 * scale} />
      <View style={styles.info}>
        <T weight="semibold" size={19 * scale}>
          {done ? g.name : `${g.name}: ${TIER_NAMES[tier]}`}
        </T>
        <T size={15 * scale} color={colors.inkSoft}>
          {done
            ? `All upgrades bought ${stars}`
            : locked
              ? `Own ${threshold} to unlock (${owned}/${threshold}) ${stars}`
              : `Doubles ${g.name.toLowerCase()} output ${stars}`}
        </T>
      </View>
      {!done && !locked && (
        <InkButton
          disabled={!affordable}
          haptic={false}
          color={colors.grass}
          accessibilityLabel={`Buy ${TIER_NAMES[tier]} for ${g.name}`}
          onPress={() => {
            if (game.buyUpgrade(idx)) {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              sound.play('upgrade');
            }
          }}
          style={{ minWidth: 104 * scale }}
        >
          <HoneyDrop size={14 * scale} />
          <T weight="bold" size={18 * scale} color={affordable ? colors.ink : colors.inkSoft}>
            {formatHoney(upgradeCost(idx))}
          </T>
        </InkButton>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { width: '100%', maxWidth: 720, alignSelf: 'center', padding: 20, paddingTop: 28 },
  empty: { marginTop: 12, lineHeight: 24 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: INK_WIDTH / 2,
    borderBottomColor: colors.paperDeep,
  },
  info: { flex: 1, gap: 2 },
});
