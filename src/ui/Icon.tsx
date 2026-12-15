/**
 * The two symbols on the hive screen. Native: SF Symbols on iOS, Material Symbols on Android.
 * The web build has its own file (Icon.web.tsx) so it doesn't download a whole icon font.
 */
import { SymbolView } from 'expo-symbols';

const SYMBOLS = {
  settings: { ios: 'gearshape.fill', android: 'settings', web: 'settings' },
  crown: { ios: 'crown.fill', android: 'crown', web: 'crown' },
} as const;

export type IconName = keyof typeof SYMBOLS;

export function Icon({ name, size, color }: { name: IconName; size: number; color: string }) {
  return <SymbolView name={SYMBOLS[name]} size={size} tintColor={color} />;
}
