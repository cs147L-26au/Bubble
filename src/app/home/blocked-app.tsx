// Flow 6 · The blocked-app shield. Works like One Sec: an iOS Shortcuts automation ("When Instagram is opened")
// asks the focus-gate Edge Function whether you're focusing (Start on Home, a focus block, or the duck's
// button). Only then does it open this screen with ?app=instagram&source=shortcut (Settings → Block apps on this
// iPhone). The open is recorded and lowers the duck's health. First a short breath, then: back to focus, or open
// the app anyway for 5 minutes (the Shortcut lets it through until then). Apple's Screen Time entitlement would
// allow a true block; Shortcuts are what One Sec uses without it.
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Linking, StyleSheet, Text, View } from 'react-native';
import Duck from '../../components/Duck';
import { Button, Dialog, Screen } from '../../components/ui';
import { OPEN_ANYWAY_COINS, useBubble } from '../../data/BubbleStore';
import { formatMinute } from '../../data/format';
import { appName } from '../../data/sampleData';
import { colors, font, radius, type } from '../../theme';

export default function BlockedApp() {
  const router = useRouter();
  const { app, source } = useLocalSearchParams<{ app?: string; source?: string }>();
  const { state, activeBlock, actions } = useBubble();
  const fromShortcut = source === 'shortcut';
  // From the Shortcut, the server already checked that focus is on (the phone may not have caught up yet).
  const focusing = fromShortcut || !!activeBlock || !!state.activeSession;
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
  const blockedApp = app ? appName(app) : 'This app';
  // One Sec-style pause: breathe for a few seconds before the choices appear.
  const [breathing, setBreathing] = useState(fromShortcut);
  const [left, setLeft] = useState(BREATH_S);
  const scale = useRef(new Animated.Value(0.85)).current;
  useEffect(() => {
    if (!breathing) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.1, duration: 2000, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(scale, { toValue: 0.85, duration: 2000, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    const t = setInterval(() => setLeft((n) => n - 1), 1000);
    return () => {
      loop.stop();
      clearInterval(t);
    };
  }, [breathing]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (left <= 0) setBreathing(false);
  }, [left]);
  const [unlocked, setUnlocked] = useState(false);
  const [broke, setBroke] = useState(false);
  const canPay = state.duck.coins >= OPEN_ANYWAY_COINS;
  const openAnyway = async () => {
    if (!(await actions.unlockApps(UNLOCK_MIN, blockedApp))) {
      setBroke(true);
      return;
    }
    setUnlocked(true);
    const scheme = app ? APP_LINKS[app] : undefined;
    if (scheme) Linking.openURL(scheme).catch(() => {});
  };
  // The 2–4 PM fallback is the Figma's sample shield, not a claimed live block.
  const start = activeBlock?.startMinute ?? 14 * 60;
  const end = activeBlock?.endMinute ?? 16 * 60;
  const shortStart = formatMinute(start).replace(':00', '');
  const shortEnd = formatMinute(end).replace(':00', '');
  const samePeriod = shortStart.slice(-2) === shortEnd.slice(-2);
  const range = `${samePeriod ? shortStart.slice(0, -3) : shortStart}–${shortEnd}`;
  const close = () => router.replace('/(tabs)');
  const sess = state.activeSession;
  const sessionEnd = sess && !activeBlock ? (() => {
    const d = new Date(new Date(sess.start).getTime() + sess.plannedMinutes * 60_000);
    return d.getHours() * 60 + d.getMinutes();
  })() : undefined;

  if (fromShortcut && breathing) {
    return (
      <Screen scroll={false}>
        <View style={st.content} accessibilityLiveRegion="polite">
          <Animated.View style={[st.circle, { transform: [{ scale }] }]}><Duck size={108} still /></Animated.View>
          <Text style={st.title} accessibilityRole="header">Take a breath</Text>
          <Text style={st.body}>You’re in a focus session. {left > 0 ? left : ''}</Text>
        </View>
      </Screen>
    );
  }

  if (unlocked) {
    return (
      <Screen scroll={false} footer={<Button label="Back to focus" onPress={close} />}>
        <View style={st.content}>
          <View style={st.circle}><Duck size={108} still /></View>
          <View style={st.tag}>
            <Feather name="unlock" size={12} color={colors.inkSoft} />
            <Text style={type.small}>Unlocked for {UNLOCK_MIN} minutes</Text>
          </View>
          <Text style={st.title} accessibilityRole="header">{blockedApp} is open for {UNLOCK_MIN} min</Text>
          <Text style={st.body}>That cost {OPEN_ANYWAY_COINS} coins. Tap ◀ in the top-left corner to go back to it.</Text>
        </View>
      </Screen>
    );
  }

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
        <Button label="Back to focus" onPress={close} />
        {fromShortcut ? (
          canPay && !broke ? (
            <Button label={`Open anyway · ${OPEN_ANYWAY_COINS} coins for ${UNLOCK_MIN} min`} kind="text" onPress={openAnyway} />
          ) : (
            <Text style={[type.small, { textAlign: 'center', marginTop: 6 }]}>
              Opening it anyway costs {OPEN_ANYWAY_COINS} coins. You have {state.duck.coins}. Finish a focus session to earn more.
            </Text>
          )
        ) : (
          <Button label="Turn off blocking" kind="text" onPress={() => setConfirmOff(true)} />
        )}
      </>}
    >
      <View style={st.content}>
        <View style={st.circle}><Duck size={108} still /></View>
        <View style={st.tag}>
          <Feather name="lock" size={12} color={colors.inkSoft} />
          <Text style={type.small}>{blockedApp} is blocked</Text>
        </View>
        <Text style={st.title} accessibilityRole="header">
          {name}’s keeping this closed{'\n'}until {formatMinute(sessionEnd ?? end)}
        </Text>
        <Text style={st.body}>
          {sessionEnd ? `You’re in a focus session.` : `You chose to block ${blockedApp} from ${range}.`} Stay off it and {name} stays healthy.
        </Text>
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

const BREATH_S = 5;
const UNLOCK_MIN = 5;
/** Links that open each app (so "Open anyway" goes straight back to it). */
const APP_LINKS: Record<string, string> = {
  instagram: 'instagram://',
  youtube: 'youtube://',
  tiktok: 'snssdk1233://',
  x: 'twitter://',
  snapchat: 'snapchat://',
  reddit: 'reddit://',
  facebook: 'fb://',
  linkedin: 'linkedin://',
  pinterest: 'pinterest://',
  discord: 'discord://',
  twitch: 'twitch://',
  netflix: 'nflx://',
  threads: 'barcelona://',
};

const st = StyleSheet.create({
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 30 },
  circle: { width: 230, height: 230, borderRadius: radius.pill, backgroundColor: colors.butter, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.pill, backgroundColor: colors.card, paddingHorizontal: 14, paddingVertical: 5, marginBottom: 10 },
  title: { ...type.title, fontFamily: font.semibold, textAlign: 'center', lineHeight: 31 },
  body: { ...type.body, fontSize: 17, lineHeight: 25, textAlign: 'center', marginTop: 12 },
});
