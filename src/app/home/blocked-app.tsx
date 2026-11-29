// Flow 6 · The phone's blocked-app shield, reproduced as a walkable screen.
// Wizard of Oz: an Expo app cannot block another iOS app (that needs Apple's Screen Time
// entitlement). To make it work on a real phone, an iOS Shortcuts automation ("When Instagram is
// opened → Open URL") opens this screen with ?app=instagram&source=shortcut (README · App blocking).
// During focus that open is recorded and lowers the duck's health; outside focus the screen says
// the app isn't blocked. "Close Instagram" returns Home; turning off blocking updates Bubble's setting.
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Duck from '../../components/Duck';
import { Button, Dialog, Screen } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { formatMinute } from '../../data/format';
import { appName } from '../../data/sampleData';
import { colors, font, radius, type } from '../../theme';

export default function BlockedApp() {
  const router = useRouter();
  const { app, source } = useLocalSearchParams<{ app?: string; source?: string }>();
  const { state, activeBlock, actions } = useBubble();
  const fromShortcut = source === 'shortcut';
  const focusing = !!activeBlock || !!state.activeSession;
  const blocking = state.settings.blockingEnabled && (!app || state.settings.blockedAppIds.includes(app));
  // A real open from the Shortcut during focus counts against the duck (once per visit).
  const counted = useRef(false);
  useEffect(() => {
    if (fromShortcut && focusing && blocking && !counted.current) {
      counted.current = true;
      actions.recordBlockedAppOpen(app ?? 'instagram');
    }
  }, [fromShortcut, focusing, blocking]); // eslint-disable-line react-hooks/exhaustive-deps
  const [confirmOff, setConfirmOff] = useState(false);
  const name = state.duck.name;
  const blockedApp = appName(app ?? 'instagram');
  // The 2–4 PM fallback is the Figma's sample shield, not a claimed live block.
  const start = activeBlock?.startMinute ?? 14 * 60;
  const end = activeBlock?.endMinute ?? 16 * 60;
  const shortStart = formatMinute(start).replace(':00', '');
  const shortEnd = formatMinute(end).replace(':00', '');
  const samePeriod = shortStart.slice(-2) === shortEnd.slice(-2);
  const range = `${samePeriod ? shortStart.slice(0, -3) : shortStart}–${shortEnd}`;
  const close = () => router.replace('/(tabs)');

  if (fromShortcut && !(focusing && blocking)) {
    return (
      <Screen scroll={false} footer={<Button label="Go to Bubble" onPress={close} />}>
        <View style={st.content}>
          <View style={st.circle}><Duck size={108} still /></View>
          <View style={st.tag}>
            <Feather name="unlock" size={12} color={colors.inkSoft} />
            <Text style={type.small}>{blockedApp} isn’t blocked right now</Text>
          </View>
          <Text style={st.title} accessibilityRole="header">You’re free to use {blockedApp}</Text>
          <Text style={st.body}>
            {!blocking ? `${blockedApp} isn’t on your blocked list.` : 'No focus block is on right now.'} Swipe back to keep going.
          </Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen
      scroll={false}
      footer={<>
        <Button label={`Close ${blockedApp}`} onPress={close} />
        <Button label="Turn off blocking" kind="text" onPress={() => setConfirmOff(true)} />
      </>}
    >
      <View style={st.content}>
        <View style={st.circle}><Duck size={108} still /></View>
        <View style={st.tag}>
          <Feather name="lock" size={12} color={colors.inkSoft} />
          <Text style={type.small}>{blockedApp} is blocked</Text>
        </View>
        <Text style={st.title} accessibilityRole="header">{name}’s keeping this closed{'\n'}until {formatMinute(end)}</Text>
        <Text style={st.body}>You chose to block {blockedApp} from {range}. Stay off it and {name} stays healthy.</Text>
      </View>
      <Dialog
        visible={confirmOff}
        icon="shield-off"
        title="Turn off blocking?"
        body={`Your ${state.settings.blockedAppIds.length} apps will open right away. Using them during your blocked hours lowers ${name}’s health.`}
        cancel="Keep blocking"
        confirm="Turn off"
        onCancel={() => setConfirmOff(false)}
        onConfirm={() => {
          setConfirmOff(false);
          actions.setBlockingEnabled(false);
          close();
        }}
      />
    </Screen>
  );
}

const st = StyleSheet.create({
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 30 },
  circle: { width: 230, height: 230, borderRadius: radius.pill, backgroundColor: colors.butter, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.pill, backgroundColor: colors.card, paddingHorizontal: 14, paddingVertical: 5, marginBottom: 10 },
  title: { ...type.title, fontFamily: font.semibold, textAlign: 'center', lineHeight: 31 },
  body: { ...type.body, fontSize: 17, lineHeight: 25, textAlign: 'center', marginTop: 12 },
});
