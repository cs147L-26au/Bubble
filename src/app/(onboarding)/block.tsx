import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import AppIcon from '../../components/AppIcon';
import { Button, Check, Dialog, Screen, StepHeader, Title, useInSettings } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { BLOCKABLE, EXTRA_BLOCKABLE } from '../../data/sampleData';
import { colors, radius, type } from '../../theme';

const EXTRA_APP_IDS = new Set(EXTRA_BLOCKABLE.map((app) => app.id));

export default function Block() {
  const router = useRouter();
  const { state, actions } = useBubble();
  const inSettings = useInSettings();
  const [selected, setSelected] = useState<string[]>(state.settings.blockedAppIds);
  const [showSkip, setShowSkip] = useState(false);
  const blocking = selected.length > 0;

  // Refresh the apps edited on "Add an app" without discarding draft tile choices.
  useFocusEffect(
    useCallback(() => {
      setSelected((current) => [
        ...current.filter((id) => !EXTRA_APP_IDS.has(id)),
        ...state.settings.blockedAppIds.filter((id) => EXTRA_APP_IDS.has(id)),
      ]);
    }, [state.settings.blockedAppIds]),
  );

  const toggle = (id: string) => setSelected((current) => (
    current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
  ));

  const save = (ids = selected) => {
    actions.setBlockedApps(ids, ids.length > 0);
    if (inSettings) router.back();
    else router.push('/(onboarding)/hours');
  };

  return (
    <Screen
      footer={
        <>
          <Button
            label={inSettings ? `Save · ${selected.length} selected` : 'Next'}
            wide={inSettings}
            onPress={() => (inSettings || blocking ? save() : setShowSkip(true))}
          />
          {!inSettings ? (
            <Button label="Continue without blocking" kind="text" onPress={() => setShowSkip(true)} />
          ) : null}
        </>
      }
    >
      <StepHeader step={inSettings ? undefined : 2} />
      <Title title="Which apps distract you most?" highlight="distract" subtitle="Choose the apps you’d like a little space from." />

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
                <AppIcon id={a.id} />
                <Check on={on} square />
              </View>
              <Text style={[type.label, { fontSize: 14 }]}>{a.name}</Text>
            </Pressable>
          );
        })}
        <Pressable
          onPress={() => router.push('/add-app')}
          accessibilityRole="button"
          accessibilityLabel="Another app"
          style={[st.tile, st.anotherTile]}
        >
          <View style={[st.letter, { backgroundColor: colors.card }]}>
            <Feather name="plus" size={12} color={colors.ink} />
          </View>
          <Text style={[type.label, { fontSize: 14 }]}>Another app</Text>
        </Pressable>
      </View>

      <Dialog
        visible={showSkip}
        icon="alert-circle"
        title="No apps selected"
        body="Are you sure you want to continue without blocking any apps?"
        cancel="Continue anyway"
        confirm="Choose apps"
        onCancel={() => {
          setShowSkip(false);
          save([]);
        }}
        onConfirm={() => setShowSkip(false)}
      />
    </Screen>
  );
}

const st = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  tile: { width: '49%', height: 84, backgroundColor: colors.card, borderRadius: radius.md, padding: 12, justifyContent: 'space-between', borderWidth: 1.5, borderColor: 'transparent' },
  tileOn: { backgroundColor: colors.butter, borderColor: colors.ink },
  anotherTile: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.inkMuted },
  tileTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  letter: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
});
