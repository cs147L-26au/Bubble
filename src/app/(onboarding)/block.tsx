// Step 2 · What pulls you away? Tiles to pick apps, plus the App blocking switch.
// Turning blocking off asks first (HE #35). Continue is disabled until an app is picked,
// with an explicit skip (HE #18). From Settings it saves and goes back.

import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Button, Check, Dialog, Screen, StepHeader, Title, useInSettings } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { BLOCKABLE } from '../../data/sampleData';
import { colors, font, radius, type } from '../../theme';

export default function Block() {
  const router = useRouter();
  const { state, actions } = useBubble();
  const inSettings = useInSettings();
  const [selected, setSelected] = useState<string[]>(state.settings.blockedAppIds);
  const [blocking, setBlocking] = useState(state.settings.blockingEnabled);
  const [confirmOff, setConfirmOff] = useState(false);

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const save = () => {
    actions.setBlockedApps(selected);
    actions.setBlockingEnabled(blocking);
    if (inSettings) router.back();
    else router.push('/(onboarding)/hours');
  };

  return (
    <Screen
      footer={
        inSettings ? (
          <Button label="Save" onPress={save} />
        ) : (
          <>
            <Button label={selected.length ? `Continue` : 'Pick at least one app'} onPress={save} disabled={selected.length === 0} />
            <Button label="Skip for now" kind="text" onPress={() => router.push('/(onboarding)/hours')} />
          </>
        )
      }
    >
      <StepHeader step={inSettings ? undefined : 2} />
      <Title title="What pulls you away?" highlight="pulls" subtitle="Choose the apps you'd like a little space from." />

      <View style={st.switchRow}>
        <Text style={[type.label, { flex: 1 }]}>App blocking</Text>
        <Switch
          value={blocking}
          onValueChange={(on) => (on ? setBlocking(true) : setConfirmOff(true))}
          trackColor={{ true: colors.ink, false: colors.line }}
          thumbColor={colors.white}
          accessibilityLabel="App blocking"
        />
      </View>

      <View style={st.grid}>
        {BLOCKABLE.map((a) => {
          const on = selected.includes(a.id);
          return (
            <Pressable
              key={a.id}
              onPress={() => toggle(a.id)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={a.name}
              style={[st.tile, on && st.tileOn]}
            >
              <View style={st.tileTop}>
                <View style={[st.letter, on && { backgroundColor: colors.butterDeep }]}>
                  <Text style={st.letterText}>{a.name[0]}</Text>
                </View>
                <Check on={on} />
              </View>
              <Text style={[type.label, { fontSize: 14 }]}>{a.name}</Text>
            </Pressable>
          );
        })}
        <Pressable
          onPress={() => Alert.alert('Another app', 'In this prototype you can pick from the apps shown. A real build would list every app on your phone.')}
          accessibilityRole="button"
          style={[st.tile, { backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.ink }]}
        >
          <View style={[st.letter, { backgroundColor: colors.card }]}>
            <Feather name="plus" size={12} color={colors.ink} />
          </View>
          <Text style={[type.label, { fontSize: 14, marginTop: 14 }]}>Another app</Text>
        </Pressable>
      </View>

      <Dialog
        visible={confirmOff}
        icon="shield-off"
        title="Turn off app blocking?"
        body="Your chosen apps will open normally, even during focus hours, until you turn this back on."
        cancel="Keep on"
        confirm="Turn off"
        onCancel={() => setConfirmOff(false)}
        onConfirm={() => {
          setBlocking(false);
          setConfirmOff(false);
        }}
      />
    </Screen>
  );
}

const st = StyleSheet.create({
  switchRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  tile: { width: '48.5%', height: 92, backgroundColor: colors.card, borderRadius: radius.md, padding: 12, justifyContent: 'space-between', borderWidth: 1.5, borderColor: 'transparent' },
  tileOn: { backgroundColor: colors.butter, borderColor: colors.ink },
  tileTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  letter: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  letterText: { fontFamily: font.semibold, fontSize: 11, color: colors.ink },
});
