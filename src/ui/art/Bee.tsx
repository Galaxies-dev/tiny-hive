/** Placeholder art (milestone 1): a small ink-outlined bee, facing right. */
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';

import { colors } from '@/ui/theme';

export function Bee({ size, fat = false }: { size: number; fat?: boolean }) {
  const body = fat ? '#E9A93A' : colors.honey;
  return (
    <Svg width={size} height={size * 0.8} viewBox="0 0 40 32">
      <Ellipse cx={15} cy={9} rx={8} ry={6} fill={colors.white} fillOpacity={0.85} stroke={colors.ink} strokeWidth={1.6} />
      <Ellipse cx={23} cy={8} rx={6} ry={5} fill={colors.white} fillOpacity={0.85} stroke={colors.ink} strokeWidth={1.6} />
      <Ellipse cx={19} cy={20} rx={fat ? 15 : 13} ry={fat ? 10 : 8} fill={body} stroke={colors.ink} strokeWidth={1.8} />
      <Path d="M14 13 q-2 7 0 14 M21 12 q-2 8 0 16" stroke={colors.ink} strokeWidth={3} fill="none" strokeLinecap="round" />
      <Circle cx={29} cy={18} r={1.8} fill={colors.ink} />
      <Path d="M5 20 l-4 1" stroke={colors.ink} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}
