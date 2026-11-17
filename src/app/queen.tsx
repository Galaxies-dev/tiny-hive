/**
 * "New queen" (prestige): resets honey, bees and upgrades for royal jelly. Each jelly adds 2% to all
 * production forever. Available once lifetime honey passes 1 billion. Two taps to confirm.
 */
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { canPrestige, formatHoney, jellyGain, JELLY_BONUS, PRESTIGE_THRESHOLD } from '@/game';
import { sound } from '@/state/sound';
import { game, useGame } from '@/state/store';
import { art } from '@/ui/art/images';
import { HoneyDrop, InkButton, T } from '@/ui/kit';
import { colors, INK_WIDTH, useLayout } from '@/ui/theme';

const pct = (jelly: number) => `+${Math.round(jelly * JELLY_BONUS * 100)}%`;

export default function QueenSheet() {
  const { scale } = useLayout();
  const ready = useGame(canPrestige);
  const gain = useGame(jellyGain);
  const jelly = useGame((s) => s.jelly);
  const queens = useGame((s) => s.queens);
  const life = useGame((s) => formatHoney(s.life));
  const [confirm, setConfirm] = useState(false);

  const crown = () => {
    if (!confirm) return setConfirm(true);
    if (game.prestige()) {
      sound.play('queen');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    }
  };

  return (
    <ScrollView contentContainerStyle={[styles.content, { gap: 14 * scale }]}>
      {art.queenCheer && <Image source={art.queenCheer} style={{ width: 120 * scale, height: 120 * scale }} contentFit="contain" />}
      <T weight="bold" size={28 * scale} style={styles.center}>
        New queen
      </T>
      <T size={17 * scale} color={colors.inkSoft} style={styles.center}>
        Crown a new queen to start a fresh hive. You keep your royal jelly, and every jelly makes all bees {pct(1)} faster, forever.
      </T>
      <View style={[styles.card, { padding: 16 * scale, gap: 8 * scale }]}>
        <Row label="Royal jelly now" value={`${jelly} (${pct(jelly)})`} scale={scale} />
        <Row label="You'd get" value={ready ? `+${gain} jelly` : '—'} scale={scale} strong />
        <Row label="After the new queen" value={ready ? `${jelly + gain} (${pct(jelly + gain)})` : '—'} scale={scale} />
        <Row label="Queens crowned" value={`${queens}`} scale={scale} />
        <View style={styles.lifeRow}>
          <HoneyDrop size={16 * scale} />
          <T size={15 * scale} color={colors.inkSoft}>
            {life} lifetime honey · needs {formatHoney(PRESTIGE_THRESHOLD)}
          </T>
        </View>
      </View>
      <T size={15 * scale} color={colors.inkSoft} style={styles.center}>
        Resets honey, bees and upgrades.
      </T>
      <InkButton onPress={crown} disabled={!ready} color={confirm ? colors.honeyDeep : colors.honey} accessibilityLabel={confirm ? 'Tap again to crown the new queen' : 'Crown a new queen'} style={styles.full}>
        <View style={[styles.btn, { paddingVertical: 14 * scale }]}>
          <T weight="bold" size={19 * scale}>
            {!ready ? 'Not yet' : confirm ? 'Tap again to crown her' : 'Crown a new queen'}
          </T>
        </View>
      </InkButton>
    </ScrollView>
  );
}

function Row({ label, value, scale, strong }: { label: string; value: string; scale: number; strong?: boolean }) {
  return (
    <View style={styles.row}>
      <T size={16 * scale} color={colors.inkSoft}>
        {label}
      </T>
      <T weight={strong ? 'bold' : 'semibold'} size={17 * scale}>
        {value}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 560, alignSelf: 'center', alignItems: 'center', padding: 24, paddingTop: 32, paddingBottom: 60 },
  center: { textAlign: 'center' },
  card: { width: '100%', backgroundColor: colors.card, borderRadius: 20, borderWidth: INK_WIDTH, borderColor: colors.paperDeep },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  lifeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  btn: { alignItems: 'center' },
  full: { width: '100%' },
});
