/** Placeholder art (milestone 1): a straw skep on a small grass island, ink outlined. */
import Svg, { Ellipse, G, Path, Rect } from 'react-native-svg';

import { colors, INK_WIDTH } from '@/ui/theme';

// Bands from top (narrow) to bottom (wide): [y, height, width]
const BANDS: [number, number, number][] = [
  [52, 30, 58],
  [74, 30, 92],
  [96, 30, 118],
  [118, 30, 138],
  [140, 30, 152],
  [162, 30, 160],
];

export function Hive({ size }: { size: number }) {
  return (
    <Svg width={size} height={size * 1.1} viewBox="0 0 200 220">
      {/* island */}
      <Ellipse cx={100} cy={196} rx={94} ry={20} fill={colors.grassDeep} stroke={colors.ink} strokeWidth={INK_WIDTH} />
      <Ellipse cx={100} cy={190} rx={90} ry={16} fill={colors.grass} />
      <Path d="M22 190 q4 -10 8 0 M44 196 q4 -12 8 0 M150 194 q4 -12 8 0 M170 188 q3 -9 6 0" stroke={colors.ink} strokeWidth={1.6} fill="none" strokeLinecap="round" />
      {/* top knob */}
      <Ellipse cx={100} cy={52} rx={14} ry={9} fill={colors.honeyDeep} stroke={colors.ink} strokeWidth={INK_WIDTH} />
      {BANDS.map(([y, h, w], i) => (
        <G key={i}>
          <Rect
            x={100 - w / 2}
            y={y}
            width={w}
            height={h}
            rx={h / 2}
            fill={i % 2 === 0 ? colors.honey : colors.honeyDeep}
            stroke={colors.ink}
            strokeWidth={INK_WIDTH}
          />
          {/* straw strokes */}
          <Path
            d={`M${100 - w / 2 + 14} ${y + h / 2} h${w * 0.18} M${100 + w * 0.08} ${y + h / 2 - 3} h${w * 0.16}`}
            stroke={colors.ink}
            strokeOpacity={0.35}
            strokeWidth={1.5}
            strokeLinecap="round"
          />
        </G>
      ))}
      {/* door */}
      <Path
        d="M84 192 v-14 a16 16 0 0 1 32 0 v14 z"
        fill={colors.door}
        stroke={colors.ink}
        strokeWidth={INK_WIDTH}
        strokeLinejoin="round"
      />
      {/* honey drip */}
      <Path
        d="M136 128 q0 12 -4 16 a4 4 0 0 0 8 0 q-4 -4 -4 -16z"
        fill={colors.honeyLight}
        stroke={colors.ink}
        strokeWidth={1.6}
      />
    </Svg>
  );
}
