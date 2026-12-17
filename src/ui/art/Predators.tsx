/**
 * Drawn ink-outline art for the predators and guard bees, in the style of the placeholder Bee.
 * All face right, like the bees. Swap in generated art later through src/ui/art/images.ts if wanted.
 */
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';

import type { PredatorKind } from '@/game';
import { colors } from '@/ui/theme';

const STROKE = { stroke: colors.ink, strokeWidth: 1.8, strokeLinejoin: 'round' as const };

/** Narrow wings swept back over the waist (round ones read as goggles at this size). */
function Wings() {
  const wing = { fill: colors.white, fillOpacity: 0.85, ...STROKE, strokeWidth: 1.4 };
  return (
    <>
      <Path d="M24 16 C19 6 10 4 9 8 C8 12 16 15 24 16 Z" {...wing} />
      <Path d="M25 15 C24 6 18 2 15.5 5 C13.5 8 19 13 25 15 Z" {...wing} />
    </>
  );
}

/** Slim, pointy and cross: wasps (yellow) and hornets (bigger, orange-brown). */
function Stinger({ size, body, stripe }: { size: number; body: string; stripe: string }) {
  return (
    <Svg width={size} height={size * 0.8} viewBox="0 0 40 32">
      {/* abdomen, pointing back to a stinger */}
      <Path d="M4 21 L1 22 L4 23" fill={colors.ink} {...STROKE} strokeWidth={1.2} />
      <Path d="M5 22 C7 14 17 14 20 19 C17 26 8 28 5 22 Z" fill={body} {...STROKE} />
      <Path d="M9 16.5 q-1.5 5 0 10 M14 15.5 q-1.5 6 0 11" stroke={stripe} strokeWidth={2.6} fill="none" strokeLinecap="round" />
      {/* waist, thorax, head */}
      <Ellipse cx={23} cy={19} rx={4} ry={3.6} fill={stripe} {...STROKE} />
      <Wings />
      <Circle cx={30.5} cy={18} r={5.5} fill={body} {...STROKE} />
      {/* cross brow and eye */}
      <Path d="M30 13.8 l4.2 1.8" stroke={colors.ink} strokeWidth={1.8} strokeLinecap="round" />
      <Circle cx={32.4} cy={17.4} r={1.5} fill={colors.ink} />
      <Path d="M32 9 q2 -4 5 -4 M29 9.5 q0 -4 2.5 -5.5" stroke={colors.ink} strokeWidth={1.4} fill="none" strokeLinecap="round" />
      <Path d="M21 23 l-2 5 M25 23 l1 5" stroke={colors.ink} strokeWidth={1.4} strokeLinecap="round" />
    </Svg>
  );
}

export function Wasp({ size }: { size: number }) {
  return <Stinger size={size} body="#F5D33B" stripe={colors.ink} />;
}

export function Hornet({ size }: { size: number }) {
  return <Stinger size={size} body="#E08A3C" stripe="#6B3A1E" />;
}

/** A round, hungry bear head with a paw reaching for the honey. */
export function Bear({ size }: { size: number }) {
  const fur = '#A8704A';
  const light = '#E3BC8E';
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Circle cx={10} cy={9} r={5.5} fill={fur} {...STROKE} />
      <Circle cx={30} cy={9} r={5.5} fill={fur} {...STROKE} />
      <Circle cx={10} cy={9} r={2.6} fill={light} />
      <Circle cx={30} cy={9} r={2.6} fill={light} />
      <Circle cx={20} cy={21} r={14} fill={fur} {...STROKE} />
      <Ellipse cx={20} cy={26} rx={7.5} ry={5.5} fill={light} {...STROKE} strokeWidth={1.5} />
      <Ellipse cx={20} cy={23.5} rx={3} ry={2} fill={colors.ink} />
      <Path d="M17 28.5 q3 2.5 6 0" stroke={colors.ink} strokeWidth={1.5} fill="none" strokeLinecap="round" />
      <Circle cx={14} cy={18} r={1.7} fill={colors.ink} />
      <Circle cx={26} cy={18} r={1.7} fill={colors.ink} />
      {/* licking its lips */}
      <Path d="M21.5 29.5 q1.5 2 3 0.2" fill="#E07A7A" {...STROKE} strokeWidth={1} />
    </Svg>
  );
}

/** A worker bee on duty: a little acorn-cap helmet and a pine-needle spear. */
export function GuardBee({ size }: { size: number }) {
  return (
    <Svg width={size} height={size * 0.9} viewBox="0 0 40 36">
      <Path d="M34 4 L34 34" stroke="#8A5A34" strokeWidth={2.2} strokeLinecap="round" />
      <Path d="M31.5 7 L34 1 L36.5 7 Z" fill="#B9C2C9" {...STROKE} strokeWidth={1.4} />
      <Ellipse cx={14} cy={13} rx={7} ry={5} fill={colors.white} fillOpacity={0.85} {...STROKE} strokeWidth={1.5} />
      <Ellipse cx={21} cy={12} rx={5.5} ry={4.5} fill={colors.white} fillOpacity={0.85} {...STROKE} strokeWidth={1.5} />
      <Ellipse cx={18} cy={24} rx={12} ry={8} fill={colors.honey} {...STROKE} />
      <Path d="M13 17 q-2 7 0 14 M20 16 q-2 8 0 16" stroke={colors.ink} strokeWidth={3} fill="none" strokeLinecap="round" />
      {/* helmet */}
      <Path d="M22 17 C22 10 34 10 34 17 Z" fill="#9B6B3F" {...STROKE} strokeWidth={1.6} />
      <Path d="M23.5 14 h9" stroke="#6B4626" strokeWidth={1.2} />
      <Circle cx={28} cy={21} r={1.7} fill={colors.ink} />
      {/* arm holding the spear */}
      <Path d="M27 26 q4 0 7 -2" stroke={colors.ink} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

export function PredatorArt({ kind, size }: { kind: PredatorKind; size: number }) {
  if (kind === 'bear') return <Bear size={size} />;
  if (kind === 'hornet') return <Hornet size={size} />;
  return <Wasp size={size} />;
}
