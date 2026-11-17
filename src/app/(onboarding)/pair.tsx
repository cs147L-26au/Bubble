// Step 2 of 4: pair the physical duck (Wizard of Oz: the search always finds it).
// Each state looks different: animated searching, a happy "found" duck, a clear
// connected badge (HE #1). "Can't find my duck?" only appears after a while,
// with real troubleshooting tips (HE #19).

import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Duck from '../../components/Duck';
import { Button, Note, Screen, StepHeader } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { colors, radius, type } from '../../theme';

type Phase = 'intro' | 'searching' | 'found' | 'paired' | 'help';

const COPY: Record<Phase, { title: string; body: string }> = {
  intro: { title: 'Meet your duck', body: 'Turn your duck on by pressing its belly, then keep it close to your phone.' },
  searching: { title: 'Searching nearby…', body: 'Looking for your duck over Bluetooth. This takes a few seconds.' },
  found: { title: 'We found your duck!', body: 'Tap Connect to pair it with this phone.' },
  paired: { title: 'Paired', body: 'Your duck is connected. It will glow when you focus and droop when you get distracted.' },
  help: { title: "Can't find your duck?", body: 'Try these, then search again:' },
};

export default function Pair() {
  const router = useRouter();
  const { actions } = useBubble();
  const [phase, setPhase] = useState<Phase>('intro');
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (phase !== 'searching') return;
    setSlow(false);
    const found = setTimeout(() => setPhase('found'), 3000); // Wizard of Oz
    const tooLong = setTimeout(() => setSlow(true), 8000);
    return () => {
      clearTimeout(found);
      clearTimeout(tooLong);
    };
  }, [phase]);

  const connect = () => {
    actions.setDuckConnection('paired');
    setPhase('paired');
  };
  const skip = () => {
    actions.setDuckConnection('unpaired');
    router.push('/(onboarding)/block');
  };

  const look = phase === 'searching' ? 'searching' : phase === 'found' || phase === 'paired' ? 'found' : phase === 'help' ? 'sleepy' : 'healthy';

  const footer =
    phase === 'intro' ? (
      <>
        <Button label="Search for my duck" icon="bluetooth" onPress={() => setPhase('searching')} />
        <Button label="Set up without the duck for now" kind="text" onPress={skip} />
      </>
    ) : phase === 'searching' ? (
      <>
        <Button label="Connect" onPress={() => {}} disabled />
        {slow ? <Button label="Can't find my duck?" kind="text" onPress={() => setPhase('help')} /> : null}
      </>
    ) : phase === 'found' ? (
      <Button label="Connect" onPress={connect} />
    ) : phase === 'paired' ? (
      <Button label="Continue" onPress={() => router.push('/(onboarding)/block')} />
    ) : (
      <>
        <Button label="Search again" icon="refresh-cw" onPress={() => setPhase('searching')} />
        <Button label="Set up without the duck for now" kind="text" onPress={skip} />
      </>
    );

  return (
    <Screen footer={footer}>
      <StepHeader step={2} />
      <View style={st.stage}>
        <Duck look={look} size={150} />
        <StatusPill phase={phase} />
      </View>
      <Text style={type.title} accessibilityRole="header" accessibilityLiveRegion="polite">
        {COPY[phase].title}
      </Text>
      <Text style={[type.body, { marginTop: 8, marginBottom: 16 }]}>{COPY[phase].body}</Text>

      {phase === 'help' ? (
        <View>
          <Tip text="Make sure the duck is charged: its eyes light up when you press its belly." />
          <Tip text="Turn Bluetooth on in your phone's settings." />
          <Tip text="Hold the duck within arm's length of your phone." />
          <Tip text="Still stuck? Restart the duck by holding its belly for 10 seconds." />
        </View>
      ) : null}
      {phase === 'intro' ? (
        <Note>You can pair later from Settings. Bubble still blocks apps without the duck.</Note>
      ) : null}
    </Screen>
  );
}

function StatusPill({ phase }: { phase: Phase }) {
  const map: Record<Phase, { label: string; icon: keyof typeof Feather.glyphMap; bg: string }> = {
    intro: { label: 'Not paired', icon: 'bluetooth', bg: colors.surface },
    searching: { label: 'Searching…', icon: 'radio', bg: colors.surface },
    found: { label: 'Duck found', icon: 'check-circle', bg: colors.butter },
    paired: { label: 'Connected', icon: 'link', bg: colors.sage },
    help: { label: 'Not found yet', icon: 'alert-circle', bg: colors.peach },
  };
  const m = map[phase];
  return (
    <View style={[st.pill, { backgroundColor: m.bg }]}>
      <Feather name={m.icon} size={14} color={colors.ink} />
      <Text style={[type.caption, { color: colors.ink, marginLeft: 6, fontWeight: '600' }]}>{m.label}</Text>
    </View>
  );
}

function Tip({ text }: { text: string }) {
  return (
    <View style={{ flexDirection: 'row', marginBottom: 10 }}>
      <Feather name="check" size={16} color={colors.green} style={{ marginTop: 3 }} />
      <Text style={[type.body, { flex: 1, marginLeft: 8 }]}>{text}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  stage: {
    backgroundColor: colors.hero,
    borderRadius: radius.lg,
    height: 240,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  pill: {
    position: 'absolute',
    top: 14,
    right: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
});
