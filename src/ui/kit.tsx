import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextProps, type ViewStyle } from 'react-native';

import { colors, fonts, INK_WIDTH } from '@/ui/theme';

type Weight = keyof typeof fonts;

export function T({
  weight = 'medium',
  size = 16,
  color = colors.ink,
  style,
  ...rest
}: TextProps & { weight?: Weight; size?: number; color?: string }) {
  return <Text {...rest} style={[{ fontFamily: fonts[weight], fontSize: size, color }, style]} />;
}

/** Chunky ink-outlined button with a "pressed into the paper" offset shadow. */
export function InkButton({
  onPress,
  disabled,
  children,
  color = colors.honey,
  style,
  haptic = true,
  accessibilityLabel,
}: {
  onPress: () => void;
  disabled?: boolean;
  children: ReactNode;
  color?: string;
  style?: StyleProp<ViewStyle>;
  haptic?: boolean;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => {
        if (haptic) Haptics.selectionAsync();
        onPress();
      }}
      style={style}
    >
      {({ pressed }) => (
        <View style={styles.wrap}>
          <View style={[styles.shadow]} />
          <View
            style={[
              styles.face,
              { backgroundColor: disabled ? colors.disabled : color },
              pressed && !disabled && { transform: [{ translateY: 3 }] },
            ]}
          >
            {children}
          </View>
        </View>
      )}
    </Pressable>
  );
}

export function Badge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <View style={styles.badge}>
      <T weight="bold" size={13} color={colors.white}>
        {count > 9 ? '9+' : count}
      </T>
    </View>
  );
}

export function HoneyDrop({ size = 16 }: { size?: number }) {
  return (
    <View
      style={{
        width: size * 0.8,
        height: size,
        borderRadius: size / 2,
        borderTopLeftRadius: size * 0.08,
        transform: [{ rotate: '45deg' }],
        backgroundColor: colors.honey,
        borderWidth: 1.5,
        borderColor: colors.ink,
      }}
    />
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'relative' },
  shadow: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 3,
    bottom: -3,
    borderRadius: 18,
    backgroundColor: colors.ink,
  },
  face: {
    borderRadius: 18,
    borderWidth: INK_WIDTH,
    borderColor: colors.ink,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  badge: {
    position: 'absolute',
    top: -8,
    right: -8,
    minWidth: 24,
    height: 24,
    paddingHorizontal: 6,
    borderRadius: 12,
    backgroundColor: '#D9534F',
    borderWidth: 2,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
