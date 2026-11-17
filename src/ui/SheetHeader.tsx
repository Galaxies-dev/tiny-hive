import { StyleSheet, View } from 'react-native';

import { formatHoney } from '@/game';
import { useGame } from '@/state/store';
import { HoneyDrop, T } from '@/ui/kit';
import { colors } from '@/ui/theme';

export function SheetHeader({ title, scale }: { title: string; scale: number }) {
  const honey = useGame((s) => formatHoney(s.honey));
  return (
    <View style={styles.row}>
      <T weight="bold" size={28 * scale}>
        {title}
      </T>
      <View style={styles.honey}>
        <HoneyDrop size={18 * scale} />
        <T weight="bold" size={22 * scale} style={{ fontVariant: ['tabular-nums'] }}>
          {honey}
        </T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 2,
    borderBottomColor: colors.paperDeep,
    marginBottom: 8,
  },
  honey: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
