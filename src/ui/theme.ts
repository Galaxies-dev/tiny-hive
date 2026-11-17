import { useWindowDimensions } from 'react-native';

export const colors = {
  paper: '#FBF3E4',
  paperDeep: '#F4E6CC',
  card: '#FFF9EE',
  ink: '#3B2A1E',
  inkSoft: '#7A6250',
  honey: '#F2B33D',
  honeyDeep: '#E0952A',
  honeyLight: '#FAD889',
  grass: '#9BC27A',
  grassDeep: '#6E9A52',
  door: '#5A3A22',
  disabled: '#E7DCC8',
  white: '#FFFFFF',
};

export const fonts = {
  regular: 'Fredoka_400Regular',
  medium: 'Fredoka_500Medium',
  semibold: 'Fredoka_600SemiBold',
  bold: 'Fredoka_700Bold',
};

export const INK_WIDTH = 2.5;

/**
 * Layout scale. iPhone ≈ 1, iPad grows up to 1.6 so the hive screen looks designed for the bigger
 * screen instead of stretched. Content is also capped to a readable column width.
 */
export function useLayout() {
  const { width, height } = useWindowDimensions();
  const short = Math.min(width, height);
  const scale = Math.min(Math.max(short / 400, 1), 1.6);
  const columnWidth = Math.min(width, 640 * Math.min(scale, 1.3));
  const isTablet = short >= 600;
  return { width, height, scale, columnWidth, isTablet };
}
