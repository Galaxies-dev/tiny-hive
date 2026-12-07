/**
 * Settings: sign in or out, sync status, delete account. (Face ID on/off arrives in milestone 5.)
 * Never shows the email address: the screen is filmed, and Apple relay addresses are personal.
 * On the web there are no accounts: the Account card only says where the hive is saved.
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Platform, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { ACCOUNTS, useUser } from '@/state/account';
import { cloud, useCloudStatus } from '@/state/cloud';
import { sound, useSoundEnabled } from '@/state/sound';
import { tutorial } from '@/state/tutorial';
import { AppleSignInButton } from '@/ui/AppleSignIn';
import { FaceIdButton, useFaceId } from '@/ui/FaceId';
import { InkButton, T } from '@/ui/kit';
import { colors, INK_WIDTH, useLayout } from '@/ui/theme';

const DANGER = '#F2A99B';
/** react-native-web's switch thumb is teal by default. */
const WEB_SWITCH = Platform.OS === 'web' ? { activeThumbColor: colors.white } : {};

function timeOf(unixSeconds: number) {
  return new Date(unixSeconds * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function SettingsSheet() {
  const { scale } = useLayout();
  const { isLoaded, isSignedIn, user } = useUser();

  return (
    <ScrollView contentContainerStyle={[styles.content, { gap: 16 * scale }]}>
      <T weight="bold" size={28 * scale}>
        Settings
      </T>
      <Card title="Account" scale={scale}>
        {!ACCOUNTS ? (
          <WebGuest scale={scale} />
        ) : !isLoaded ? (
          <ActivityIndicator color={colors.inkSoft} />
        ) : isSignedIn ? (
          <SignedIn scale={scale} name={user?.firstName ?? null} />
        ) : (
          <Guest scale={scale} />
        )}
      </Card>
      <GameCard scale={scale} />
    </ScrollView>
  );
}

/** Local settings: never in the save. */
function GameCard({ scale }: { scale: number }) {
  const soundOn = useSoundEnabled();
  return (
    <Card title="Game" scale={scale}>
      <View style={styles.toggleRow}>
        <View style={styles.flex}>
          <T weight="semibold" size={18 * scale}>
            Sound
          </T>
          <T size={14 * scale} color={colors.inkSoft}>
            {Platform.OS === 'web' ? 'Sound effects in this browser.' : 'Follows the silent switch.'}
          </T>
        </View>
        <Switch value={soundOn} onValueChange={(on) => sound.setEnabled(on)} trackColor={{ true: colors.honeyDeep }} {...WEB_SWITCH} accessibilityLabel="Sound" />
      </View>
      <InkButton
        onPress={() => {
          tutorial.restart();
          router.back();
        }}
        color={colors.paperDeep}
        accessibilityLabel="Show the tutorial again"
      >
        <View style={[styles.btn, { paddingVertical: 12 * scale }]}>
          <T weight="bold" size={17 * scale}>
            Show the tutorial again
          </T>
        </View>
      </InkButton>
    </Card>
  );
}

/** Web build: guest only, saved in this browser. */
function WebGuest({ scale }: { scale: number }) {
  return (
    <>
      <T size={17 * scale} color={colors.ink}>
        You&apos;re playing in the browser. Your hive is saved in this browser only.
      </T>
      <T size={14 * scale} color={colors.inkSoft}>
        Sign-in and cloud save are in the iPhone and iPad app.
      </T>
    </>
  );
}

function Guest({ scale }: { scale: number }) {
  return (
    <>
      <T size={17 * scale} color={colors.ink}>
        You&apos;re playing as a guest. Sign in to keep your hive safe and to play on your other devices.
      </T>
      <FaceIdButton scale={scale} onSignedIn={() => router.back()} />
      <AppleSignInButton scale={scale} />
    </>
  );
}

function SignedIn({ scale, name }: { scale: number; name: string | null }) {
  const status = useCloudStatus();
  const faceId = useFaceId();
  const [working, setWorking] = useState<'signOut' | 'delete' | 'faceId' | null>(null);

  const toggleFaceId = async (on: boolean) => {
    setWorking('faceId');
    try {
      if (on) await faceId.enroll();
      else await faceId.revoke();
    } catch (e) {
      console.warn('[faceid] toggle failed', e);
    } finally {
      setWorking(null);
    }
  };

  const sync = status.busy
    ? 'Syncing…'
    : status.dirty
      ? 'Not synced yet. It will try again soon.'
      : status.lastWriteAt
        ? `Saved to your account at ${timeOf(status.lastWriteAt)}`
        : status.lastReadAt
          ? `Up to date (checked at ${timeOf(status.lastReadAt)})`
          : 'Checking your account…';

  const signOut = async () => {
    setWorking('signOut');
    const ok = await cloud.signOut();
    setWorking(null);
    if (ok) return router.back();
    Alert.alert(
      "Couldn't save your hive",
      'Your latest progress is not in your account yet. If you sign out now, it stays lost on this device.',
      [
        { text: 'Stay signed in', style: 'cancel' },
        {
          text: 'Sign out anyway',
          style: 'destructive',
          onPress: async () => {
            setWorking('signOut');
            await cloud.signOut({ force: true });
            setWorking(null);
            router.back();
          },
        },
      ],
    );
  };

  const deleteAccount = () =>
    Alert.alert(
      'Delete your account?',
      'This deletes your account, your saved hive in the cloud and the hive on this device. It cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setWorking('delete');
            try {
              // Revoke this device's Face ID credential first (best effort; deleting the user
              // removes it in Clerk too, this also clears the local key).
              if (faceId.enrolled) await faceId.revoke().catch(() => undefined);
              await cloud.deleteAccount();
              setWorking(null);
              router.back();
            } catch (e) {
              setWorking(null);
              console.warn('[auth] delete failed', e);
              Alert.alert("Couldn't delete your account", 'Check your connection and try again.');
            }
          },
        },
      ],
    );

  return (
    <>
      <T weight="semibold" size={19 * scale}>
        {name ? `Signed in with Apple as ${name}` : 'Signed in with Apple'}
      </T>
      <T size={16 * scale} color={status.dirty ? '#B4452F' : colors.inkSoft} accessibilityLabel="Sync status">
        {sync}
      </T>
      {status.notice && (
        <T size={16 * scale} color={colors.grassDeep}>
          {status.notice}
        </T>
      )}
      {faceId.supported && (
        <View style={styles.toggleRow}>
          <View style={styles.flex}>
            <T weight="semibold" size={18 * scale}>
              {faceId.name}
            </T>
            <T size={14 * scale} color={colors.inkSoft}>
              Sign back in with a glance after signing out.
            </T>
          </View>
          {working === 'faceId' ? (
            <ActivityIndicator color={colors.ink} />
          ) : (
            <Switch value={faceId.enrolled} onValueChange={toggleFaceId} trackColor={{ true: colors.honeyDeep }} accessibilityLabel={faceId.name} />
          )}
        </View>
      )}
      <InkButton onPress={signOut} disabled={working !== null} accessibilityLabel="Sign out">
        <View style={[styles.btn, { paddingVertical: 12 * scale }]}>
          {working === 'signOut' ? <ActivityIndicator color={colors.ink} /> : <T weight="bold" size={18 * scale}>Sign out</T>}
        </View>
      </InkButton>
      <T size={14 * scale} color={colors.inkSoft}>
        Signing out saves your hive to your account, then starts a fresh hive on this device.
      </T>
      <View style={styles.divider} />
      <InkButton onPress={deleteAccount} color={DANGER} disabled={working !== null} accessibilityLabel="Delete account">
        <View style={[styles.btn, { paddingVertical: 12 * scale }]}>
          {working === 'delete' ? <ActivityIndicator color={colors.ink} /> : <T weight="bold" size={18 * scale}>Delete account</T>}
        </View>
      </InkButton>
    </>
  );
}

function Card({ title, scale, children }: { title: string; scale: number; children: React.ReactNode }) {
  return (
    <View style={[styles.card, { gap: 12 * scale, padding: 18 * scale }]}>
      <T weight="semibold" size={14 * scale} color={colors.inkSoft} style={styles.caps}>
        {title}
      </T>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 640, alignSelf: 'center', padding: 20, paddingTop: 28, paddingBottom: 60 },
  card: { backgroundColor: colors.card, borderRadius: 20, borderWidth: INK_WIDTH, borderColor: colors.paperDeep },
  caps: { textTransform: 'uppercase', letterSpacing: 1 },
  btn: { alignItems: 'center' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  divider: { height: 2, backgroundColor: colors.paperDeep, marginVertical: 4 },
});
