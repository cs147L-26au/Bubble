import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import AppIcon from '../../components/AppIcon';
import { Button, Check, Dialog, Screen, StepHeader, Title, useInSettings } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { BLOCKABLE } from '../../data/sampleData';
import { colors, radius, type } from '../../theme';

export default function Block() {
  const router = useRouter();
  const { state, actions } = useBubble();
  const inSettings = useInSettings();
  const [selected, setSelected] = useState<string[]>(state.settings.blockedAppIds);
  const [dialog, setDialog] = useState<'clear' | 'skip' | null>(null);
  const blocking = selected.length > 0;

  const toggle = (id: string) => setSelected((current) => (
    current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
  ));

  const save = () => {
    actions.setBlockedApps(selected, blocking);
    if (inSettings) router.back();
    else router.push('/(onboarding)/hours');
  };

  const confirm = () => {
    if (dialog === 'clear') setSelected([]);
    if (dialog === 'skip') save();
    setDialog(null);
  };

  return (
    <Screen
      footer={
        <Button
          label={inSettings ? 'Save' : 'Continue'}
          onPress={() => (inSettings || blocking ? save() : setDialog('skip'))}
        />
      }
    >
      <StepHeader step={inSettings ? undefined : 2} />
      <Title title="What pulls you away?" highlight="pulls" subtitle="Choose the apps you'd like a little space from." />

      <View style={st.switchRow}>
        <Text style={[type.label, { flex: 1 }]}>App blocking</Text>
        <Switch
          value={blocking}
          disabled={!blocking}
          onValueChange={() => setDialog('clear')}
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
                <AppIcon id={a.id} />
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
        visible={dialog !== null}
        icon="shield-off"
        title={dialog === 'clear' ? 'Are you sure you want to deselect all these apps?' : 'Are you sure you want to continue without blocking any apps?'}
        body={dialog === 'skip' ? 'You can change this anytime.' : undefined}
        cancel="Cancel"
        confirm="Yes"
        onCancel={() => setDialog(null)}
        onConfirm={confirm}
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
});
