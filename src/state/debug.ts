/**
 * Build-time gate for the debug menu. `EXPO_PUBLIC_DEBUG_MENU=1` comes from `.env.development`
 * (dev builds only) or from the `recording` build profile's env. Expo inlines the value at build
 * time, so App Store builds never contain `true` here. Never gate this on a hidden gesture.
 */
export const DEBUG_MENU = process.env.EXPO_PUBLIC_DEBUG_MENU === '1';
