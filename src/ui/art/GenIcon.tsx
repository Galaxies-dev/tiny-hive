/** Placeholder generator icons (milestone 1). Final ink art comes from the image pipeline in M6. */
import { StyleSheet, Text, View } from 'react-native';

import { Bee } from '@/ui/art/Bee';
import { GuardBee } from '@/ui/art/Predators';
import { colors, INK_WIDTH } from '@/ui/theme';

const EMOJI: Record<string, string> = {
  forager: '🌸',
  flower: '🌻',
  beekeeper: '🧑‍🌾',
  truck: '🚚',
};

const BG: Record<string, string> = {
  worker: '#FCE7B8',
  forager: '#F9D9DE',
  flower: '#E4F0D2',
  bumblebee: '#F6DDB0',
  beekeeper: '#DDE9F2',
  truck: '#EFE0CF',
  guard: '#E3E8EC',
};

export function GenIcon({ id, size, mystery = false }: { id: string; size: number; mystery?: boolean }) {
  return (
    <View
      style={[
        styles.circle,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: mystery ? colors.disabled : BG[id] },
      ]}
    >
      {mystery ? (
        <Text style={[styles.mystery, { fontSize: size * 0.45 }]}>?</Text>
      ) : id === 'guard' ? (
        <GuardBee size={size * 0.7} />
      ) : id === 'worker' || id === 'bumblebee' ? (
        <Bee size={size * (id === 'bumblebee' ? 0.78 : 0.62)} fat={id === 'bumblebee'} />
      ) : (
        <Text style={{ fontSize: size * 0.48 }}>{EMOJI[id]}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: INK_WIDTH,
    borderColor: colors.ink,
  },
  mystery: { color: colors.inkSoft, fontFamily: 'Fredoka_700Bold' },
});
