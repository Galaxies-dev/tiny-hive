/**
 * Debug menu (dev and recording builds only, see src/state/debug.ts). It exists so the video can
 * be recorded without faking anything. The save JSON is filmed: keep it big and readable.
 */
import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { deserialize, formatDuration, saveBytes, SAVE_MAX_BYTES, type Save } from '@/game';
import { useAuth } from '@/state/account';

import { clock, naiveClock } from '@/state/clock';
import { cloud, useCloudStatus } from '@/state/cloud';
import { KEYS, storage } from '@/state/storage';
import { game, useGame } from '@/state/store';
import { InkButton, T } from '@/ui/kit';
import { colors, INK_WIDTH, useLayout } from '@/ui/theme';

const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' });

/** One key per line, arrays kept on one line, so the whole save fits on screen. */
function prettySave(save: Save): string {
  const lines = Object.entries(save).map(([k, v]) => `  "${k}": ${JSON.stringify(v).replace(/,/g, ', ')}`);
  return `{\n${lines.join(',\n')}\n}`;
}

export default function DebugSheet() {
  const { scale } = useLayout();
  // Exactly what is stored on the device (MMKV), not the in-memory copy.
  const stored = useGame(() => storage.getString(KEYS.save) ?? '');
  const save = deserialize(stored);
  const bytes = save ? saveBytes(save) : 0;
  const offset = clock.offset();
  const [confirmReset, setConfirmReset] = useState(false);
  const [naive, setNaive] = useState(naiveClock.get());

  // Skip and resume happen in one step (an autosave can't stamp `t` with the skipped clock in
  // between). The away screen closes this sheet itself before it appears.
  const skip = (seconds: number) => game.skipTime(seconds);

  return (
    <ScrollView contentContainerStyle={[styles.content, { gap: 16 * scale }]}>
      <T weight="bold" size={28 * scale}>
        Debug
      </T>

      <Section title="Time" scale={scale}>
        <T size={15 * scale} color={colors.inkSoft} accessibilityLabel="Clock state">
          Game clock is{' '}
          {offset === 0 ? 'the same as' : `${formatDuration(Math.abs(offset))} ${offset > 0 ? 'ahead of' : 'behind'}`} the device clock.
        </T>
        <View style={[styles.row, { gap: 12 * scale }]}>
          <DebugButton label="Skip 1 hour" scale={scale} onPress={() => skip(3600)} />
          <DebugButton label="Skip 8 hours" scale={scale} onPress={() => skip(8 * 3600)} />
        </View>
        <View style={[styles.row, { gap: 12 * scale }]}>
          <DebugButton label="Skip 1 day" scale={scale} onPress={() => skip(24 * 3600)} />
          <DebugButton label="Back 8 hours" scale={scale} onPress={() => skip(-8 * 3600)} />
        </View>
        <DebugButton label="Back to real time" scale={scale} onPress={() => offset !== 0 && skip(-offset)} />
      </Section>

      <Section title="Save" scale={scale}>
        <View style={styles.bytesRow}>
          <T weight="bold" size={44 * scale}>
            {bytes} bytes
          </T>
          <T size={16 * scale} color={colors.inkSoft}>
            limit {SAVE_MAX_BYTES}
          </T>
        </View>
        <View style={styles.code}>
          <T style={{ fontFamily: MONO, fontSize: 16 * scale, lineHeight: 25 * scale, color: colors.ink }} selectable>
            {save ? prettySave(save) : 'no save yet'}
          </T>
        </View>
        <DebugButton label="Test hive: 4.2B lifetime (testing only)" scale={scale} onPress={() => game.loadTestHive()} />
        <DebugButton label="Send a predator now" scale={scale} onPress={() => game.debugRaid()} />
        <DebugButton
          label={confirmReset ? 'Tap again to reset' : 'Reset local save'}
          scale={scale}
          danger
          onPress={() => {
            if (!confirmReset) return setConfirmReset(true);
            game.resetLocal();
            setConfirmReset(false);
          }}
        />
      </Section>

      <CloudSection scale={scale} />

      <Section title="Clock" scale={scale}>
        <View style={styles.toggleRow}>
          <View style={styles.flex}>
            <T weight="bold" size={19 * scale}>
              Naive clock
            </T>
            <T size={15 * scale} color={colors.inkSoft}>
              {naive
                ? 'ON: trusts the device clock. No 12 h cap, and setting the clock back and forward pays the same hours again.'
                : 'Off: a clock set back pays nothing, the save time never moves backwards, the 12 h cap always applies.'}
            </T>
          </View>
          <Switch
            value={naive}
            onValueChange={(on) => {
              naiveClock.set(on);
              setNaive(on);
            }}
            trackColor={{ true: '#E0952A' }}
            accessibilityLabel="Naive clock"
          />
        </View>
      </Section>
    </ScrollView>
  );
}

/** Force a Clerk write / read, and show what Clerk holds right now (after a reload). */
function CloudSection({ scale }: { scale: number }) {
  const { isSignedIn } = useAuth();
  const status = useCloudStatus();
  const [inClerk, setInClerk] = useState<string | null>(null);

  const peek = async () => {
    try {
      const s = await cloud.peek();
      setInClerk(s ? prettySave(s) : 'no save in Clerk yet');
    } catch (e) {
      setInClerk(`peek failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  return (
    <Section title="Cloud (Clerk)" scale={scale}>
      <T size={15 * scale} color={colors.inkSoft}>
        {isSignedIn ? 'Signed in.' : 'Guest: sign in from settings first.'} {status.dirty ? 'Dirty (last write failed).' : ''}
      </T>
      <View style={[styles.row, { gap: 12 * scale }]}>
        <DebugButton label="Force write" scale={scale} onPress={() => cloud.forceWrite()} />
        <DebugButton label="Force read" scale={scale} onPress={() => cloud.forceRead()} />
      </View>
      <DebugButton label="Show save in Clerk" scale={scale} onPress={peek} />
      {status.debugResult && (
        <T weight="semibold" size={16 * scale} accessibilityLabel="Cloud result">
          {status.debugResult}
        </T>
      )}
      {inClerk && (
        <View style={styles.code}>
          <T style={{ fontFamily: MONO, fontSize: 16 * scale, lineHeight: 25 * scale, color: colors.ink }} selectable>
            {inClerk}
          </T>
        </View>
      )}
    </Section>
  );
}

function Section({ title, scale, children }: { title: string; scale: number; children: React.ReactNode }) {
  return (
    <View style={[styles.section, { gap: 10 * scale, padding: 16 * scale }]}>
      <T weight="semibold" size={14 * scale} color={colors.inkSoft} style={styles.caps}>
        {title}
      </T>
      {children}
    </View>
  );
}

function DebugButton({ label, scale, onPress, danger }: { label: string; scale: number; onPress: () => void; danger?: boolean }) {
  return (
    <InkButton onPress={onPress} color={danger ? '#F2A99B' : colors.honeyLight} style={styles.flex} accessibilityLabel={label}>
      <T weight="bold" size={17 * scale}>
        {label}
      </T>
    </InkButton>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', padding: 20, paddingTop: 28, paddingBottom: 60 },
  section: { backgroundColor: colors.card, borderRadius: 20, borderWidth: INK_WIDTH, borderColor: colors.paperDeep },
  caps: { textTransform: 'uppercase', letterSpacing: 1 },
  row: { flexDirection: 'row' },
  flex: { flex: 1 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bytesRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  code: { backgroundColor: colors.paperDeep, borderRadius: 14, padding: 14 },
});
