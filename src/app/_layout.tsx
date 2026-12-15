import {
  Fredoka_400Regular,
  Fredoka_500Medium,
  Fredoka_600SemiBold,
  Fredoka_700Bold,
  useFonts,
} from '@expo-google-fonts/fredoka';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, Pressable } from 'react-native';

import { ACCOUNTS, AccountProvider } from '@/state/account';
import { cloud, useCloudStatus } from '@/state/cloud';
import { offerFaceId, shouldOfferFaceId } from '@/state/offers';
import { useAway } from '@/state/store';
import { useFaceId } from '@/ui/FaceId';

import { DEBUG_MENU } from '@/state/debug';
import { useAppLifecycle, useCloudSession, useGameLoop } from '@/state/lifecycle';
import { AwayOverlay } from '@/ui/AwayOverlay';
import { T } from '@/ui/kit';
import { NoticeToast } from '@/ui/NoticeToast';
import { colors } from '@/ui/theme';

SplashScreen.preventAutoHideAsync();

/** Web: sheets open as pages (no swipe to dismiss), so they get a slim header with Close. */
function WebClose() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Close"
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      style={{ paddingHorizontal: 20, paddingVertical: 8 }}
    >
      <T weight="semibold" size={17} color={colors.inkSoft}>
        ‹ Close
      </T>
    </Pressable>
  );
}

const sheet =
  Platform.OS === 'web'
    ? {
        headerShown: true,
        title: '',
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.paper },
        headerLeft: () => <WebClose />,
        contentStyle: { backgroundColor: colors.paper },
      }
    : {
        presentation: 'formSheet' as const,
        sheetAllowedDetents: [0.62, 0.95],
        sheetInitialDetentIndex: 0,
        sheetGrabberVisible: true,
        sheetCornerRadius: 28,
        contentStyle: { backgroundColor: colors.paper },
      };

export default function RootLayout() {
  return (
    <AccountProvider>
      <Game />
    </AccountProvider>
  );
}

/** The game never waits for Clerk: guests play straight away, a stored session syncs when ready. */
function Game() {
  const [loaded] = useFonts({ Fredoka_400Regular, Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold });
  useGameLoop();
  useAppLifecycle();
  useCloudSession();

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);

  if (!loaded) return null;

  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="shop" options={sheet} />
        <Stack.Screen name="upgrades" options={sheet} />
        <Stack.Screen name="settings" options={{ ...sheet, sheetAllowedDetents: [0.7, 0.95] }} />
        <Stack.Screen name="queen" options={{ ...sheet, sheetAllowedDetents: [0.8, 0.95] }} />
        {/* Sign-in offers. The web build has no accounts: there these URLs go back to the hive. */}
        <Stack.Protected guard={ACCOUNTS}>
          <Stack.Screen name="keep-safe" options={{ ...sheet, sheetAllowedDetents: [0.62] }} />
          <Stack.Screen name="face-id" options={{ ...sheet, sheetAllowedDetents: [0.6] }} />
        </Stack.Protected>
        <Stack.Protected guard={DEBUG_MENU}>
          <Stack.Screen name="debug" options={{ ...sheet, sheetAllowedDetents: [0.95] }} />
        </Stack.Protected>
      </Stack>
      <NoticeToast />
      <FaceIdOfferWatcher />
      <AwayOverlay />
    </>
  );
}

/** Opens "Use Face ID next time?" after an Apple sign-in, once the cloud read and any away screen are done. */
function FaceIdOfferWatcher() {
  const { faceIdOfferDue, busy } = useCloudStatus();
  const away = useAway();
  const { ready, supported, enrolled } = useFaceId();
  useEffect(() => {
    if (!faceIdOfferDue || busy || away || !ready) return;
    const id = setTimeout(() => {
      cloud.clearFaceIdOffer();
      if (shouldOfferFaceId(supported, enrolled)) offerFaceId();
    }, 1500);
    return () => clearTimeout(id);
  }, [faceIdOfferDue, busy, away, ready, supported, enrolled]);
  return null;
}
