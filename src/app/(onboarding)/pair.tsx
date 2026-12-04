// Step 1 · Pair, name, and adopt a duck without leaving the setup step.
// Demo discovery is simulated. Physical ducks use the Wi-Fi link flow.

import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import Duck from '../../components/Duck';
import { Button, Dialog, Field, Screen, StepHeader, Title, useInSettings } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { colors, font, radius, type } from '../../theme';

type Phase = 'intro' | 'demo-paused' | 'searching' | 'found' | 'paired' | 'name' | 'adopted' | 'lost' | 'rescan';
const SUGGESTIONS = ['Pip', 'Sunny', 'Waddles', 'Nugget'];

export default function Pair() {
  const router = useRouter();
  const { state, actions, cloud } = useBubble();
  const inSettings = useInSettings();
  const [phase, setPhase] = useState<Phase>(inSettings ? 'rescan' : 'intro');
  const [askDemo, setAskDemo] = useState(false);
  const [helpFrom, setHelpFrom] = useState<Phase>('intro');
  const [name, setName] = useState(state.duck.name || 'Pip');
  const [adoptedAt, setAdoptedAt] = useState(() => new Date());

  useEffect(() => {
    if (phase !== 'searching') return;
    const timer = setTimeout(() => setPhase('found'), 5000);
    return () => clearTimeout(timer);
  }, [phase]);

  const onward = () => (inSettings ? router.back() : router.push('/(onboarding)/block'));
  const showHelp = () => {
    setHelpFrom(phase);
    setPhase('lost');
  };
  const back = () => {
    if (phase === 'intro' || (inSettings && phase === 'rescan')) return router.back();
    const previous: Partial<Record<Phase, Phase>> = {
      'demo-paused': 'intro', searching: inSettings ? 'rescan' : 'intro', found: 'searching',
      paired: 'found', name: 'paired', adopted: 'name', lost: helpFrom, rescan: 'found',
    };
    Keyboard.dismiss();
    setPhase(previous[phase] ?? 'intro');
  };
  const adopt = () => {
    if (!name.trim()) return;
    Keyboard.dismiss();
    actions.setDuckName(name.trim());
    setName(name.trim());
    setAdoptedAt(new Date());
    setPhase('adopted');
  };

  if (phase === 'lost') {
    const canLink = cloud && state.user?.cloud;
    return (
      <Screen footer={
        state.device ? (
          <Button label={inSettings ? 'Done' : 'Continue'} onPress={() => inSettings ? onward() : setPhase('name')} />
        ) : (
          <>
            {canLink ? <Button label="Try Wi-Fi linking" onPress={() => router.push('/settings/link-duck')} /> : null}
            <Button label="Retry demo pairing" kind={canLink ? 'secondary' : undefined} onPress={() => setPhase('searching')} />
            <Button label="Continue without pairing" kind="text" onPress={onward} />
          </>
        )
      }>
        <StepHeader step={inSettings ? undefined : 1} onBack={back} />
        {state.device ? (
          <Title title="Your duck is linked" highlight="linked" subtitle="It can send updates to bubble once it checks in over Wi-Fi." />
        ) : (
          <>
            <Title title="Trouble connecting?" highlight="connecting" subtitle="To connect your physical duck, check these steps." />
            <View style={st.checklist}>
              <Text style={type.body}>1. Sign in to your bubble account.</Text>
              <Text style={type.body}>2. Check the sticker under your duck and enter its exact ID and code.</Text>
              <Text style={type.body}>3. Make sure your duck has Wi-Fi so it can send updates after linking.</Text>
              <Text style={type.body}>If your duck is linked to another account, unlink it from that account first.</Text>
            </View>
            <Text style={type.body}>You can still start focus sessions on your phone. Without a linked duck, its button can’t start or end sessions, and bubble won’t get sleep or screen-break data from it.</Text>
            <Text style={[type.body, st.linkLater]}>To link later, sign in and go to Settings → Duck &amp; device → Link your duck over Wi-Fi.</Text>
          </>
        )}
      </Screen>
    );
  }

  const copy = {
    intro: {
      title: 'Meet your duck', hl: 'duck',
      sub: 'Your duck is a reflection of your digital habits. Healthy digital habits = a healthy duck.',
    },
    'demo-paused': {
      title: 'Demo pairing paused', hl: 'paused',
      sub: 'You can retry the demo or get help connecting a physical duck.',
    },
    searching: {
      title: 'Looking for your demo duck…', hl: 'duck',
      sub: 'For a physical duck, use Wi-Fi linking.',
    },
    found: { title: 'We found your duck!', hl: 'duck', sub: 'Your bubble duck is ready to be your focus buddy.' },
    paired: { title: 'You’re paired!', hl: 'paired', sub: 'You and your duck are ready for a fresh start.' },
    name: { title: 'Name your duck', hl: 'duck', sub: 'This little one is yours now. What should we call it?' },
    adopted: {
      title: `${state.duck.name} is officially yours!`, hl: 'yours',
      sub: `${state.duck.name} is now yours to take care of. When your digital habits are healthy, ${state.duck.name} is too.`,
    },
    rescan: { title: 'Pair another demo duck', hl: 'duck', sub: 'For a physical duck, use Wi-Fi linking.' },
  };
  const c = copy[phase];
  const rings = phase === 'searching' || phase === 'rescan';
  const faded = phase === 'demo-paused';
  const duckSize = rings ? 120 : phase === 'name' ? 128 : phase === 'adopted' ? 138 : phase === 'intro' || phase === 'demo-paused' ? 168 : 156;
  const adoptionDate = adoptedAt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  const footer =
    phase === 'intro' ? (
      <>
        <Button label="Start demo pairing" onPress={() => setAskDemo(true)} />
        <Button label="Trouble connecting?" kind="text" onPress={showHelp} />
      </>
    ) : phase === 'demo-paused' ? (
      <>
        <Button label="Try again" onPress={() => setAskDemo(true)} />
        <Button label="Trouble connecting?" kind="text" onPress={showHelp} />
      </>
    ) : phase === 'searching' ? (
      <Pressable accessibilityRole="button" onPress={showHelp} style={st.searchLink} hitSlop={8}>
        <Text style={st.searchLinkText}>Trouble connecting?</Text>
      </Pressable>
    ) : phase === 'rescan' ? (
      <>
        <Button label="Scan Again" onPress={() => setPhase('searching')} />
        <Button label="Trouble connecting?" kind="text" onPress={showHelp} />
      </>
    ) : phase === 'found' ? (
      <>
        <Button label="Pair This Duck" onPress={() => { actions.setDuckConnection('paired'); setPhase('paired'); }} />
        <Button label="Find Another Duck" kind="text" onPress={() => setPhase('rescan')} />
      </>
    ) : phase === 'paired' ? (
      <Button label={inSettings ? 'Done' : 'Continue'} onPress={() => inSettings ? onward() : setPhase('name')} />
    ) : phase === 'name' ? (
      <>
        <View style={st.nameForm}>
          <View>
            <Field
              label="Your duck’s name"
              compact
              value={name}
              onChangeText={setName}
              maxLength={16}
              autoCorrect={false}
              returnKeyType="done"
              onSubmitEditing={adopt}
              style={st.nameInput}
            />
            <Text pointerEvents="none" style={st.counter}>{name.length}/16</Text>
          </View>
          <Text style={[type.small, st.ideas]}>Need ideas?</Text>
          <View style={st.suggestions}>
            {SUGGESTIONS.map((suggestion) => (
              <Pressable
                key={suggestion}
                accessibilityRole="button"
                accessibilityLabel={`Name your duck ${suggestion}`}
                accessibilityState={{ selected: name === suggestion }}
                onPress={() => setName(suggestion)}
                style={[st.suggestion, name === suggestion && st.selectedSuggestion]}
              >
                <Text style={[type.label, st.suggestionText]}>{suggestion}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <Button label={`Adopt ${name.trim() || 'Pip'}`} disabled={!name.trim()} onPress={adopt} />
      </>
    ) : (
      <>
        <View style={st.certificate}>
          <Text style={[type.caption, st.certificateHeading]}>ADOPTION CERTIFICATE</Text>
          {[
            ['Name', state.duck.name],
            ['Adopted', adoptionDate],
            ['Caretaker', state.user?.name || 'You'],
          ].map(([label, value]) => (
            <View key={label} style={st.certificateRow}>
              <Text style={type.body}>{label}</Text>
              <Text style={[type.label, st.certificateValue]}>{value}</Text>
            </View>
          ))}
        </View>
        <Button label="Continue to Focus Setup" onPress={onward} />
      </>
    );

  return (
    <Screen scroll={false} style={st.content} footer={footer}>
      <StepHeader step={inSettings ? undefined : 1} onBack={back} />
      <Title title={c.title} highlight={c.hl} subtitle={c.sub} centered />
      <View style={st.hero}>
        {rings ? <Rings grey={phase === 'rescan' || inSettings} /> : null}
        <View style={faded ? st.fadedDuck : undefined}>
          <Duck size={duckSize} look={phase === 'searching' ? 'searching' : 'healthy'} />
        </View>
        {phase === 'paired' ? (
          <View style={st.checkBadge} accessibilityLabel="Duck paired">
            <Feather name="check" size={26} color={colors.white} />
          </View>
        ) : null}
      </View>
      <Dialog
        visible={askDemo}
        icon="search"
        title="Try demo pairing?"
        body="This demo simulates finding a duck. To link a physical duck over Wi-Fi, choose Trouble connecting?"
        cancel="Not Now"
        confirm="Start demo"
        onCancel={() => { setAskDemo(false); setPhase('demo-paused'); }}
        onConfirm={() => { setAskDemo(false); setPhase('searching'); }}
      />
    </Screen>
  );
}

/** Three yellow rings breathe through the three Figma discovery frames. */
function Rings({ grey }: { grey: boolean }) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return (
    <View style={st.rings} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {[180, 260, 340].map((size, index) => (
        <Animated.View
          key={size}
          style={[
            st.ring,
            {
              width: size, height: size, borderRadius: size / 2,
              borderColor: grey ? colors.line : colors.marker,
              opacity: grey ? 1 : 1 - index * 0.15,
              transform: [{ scale: grey ? 1 : pulse.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1] }) }],
            },
          ]}
        />
      ))}
    </View>
  );
}

const st = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 0 },
  checklist: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, gap: 8, marginBottom: 16 },
  linkLater: { marginTop: 10 },
  hero: { flex: 1, minHeight: 180, alignItems: 'center', justifyContent: 'center' },
  fadedDuck: { opacity: 0.45 },
  rings: { position: 'absolute', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%' },
  ring: { position: 'absolute', borderWidth: 1.5 },
  checkBadge: { position: 'absolute', top: '35%', right: 30, width: 48, height: 48, borderRadius: radius.pill, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  searchLink: { minHeight: 54, justifyContent: 'center', alignItems: 'center' },
  searchLinkText: { ...type.small, fontFamily: font.medium, fontSize: 14, fontStyle: 'italic', textDecorationLine: 'underline' },
  nameForm: { alignSelf: 'stretch', marginBottom: 6 },
  nameInput: { borderWidth: 1, borderColor: colors.marker, paddingRight: 68, fontFamily: font.medium, fontSize: 17 },
  counter: { ...type.small, position: 'absolute', right: 20, bottom: 18, fontSize: 12 },
  ideas: { marginTop: 12, marginBottom: 10 },
  suggestions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  suggestion: { backgroundColor: colors.card, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8 },
  selectedSuggestion: { backgroundColor: colors.butterDeep },
  suggestionText: { fontSize: 14, lineHeight: 18 },
  certificate: { backgroundColor: colors.butterDeep, borderRadius: radius.lg, paddingHorizontal: 20, paddingVertical: 14, alignSelf: 'stretch', gap: 8, marginBottom: 6 },
  certificateHeading: { fontFamily: font.semibold, fontSize: 11, letterSpacing: 1.1, color: colors.inkSoft },
  certificateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  certificateValue: { fontFamily: font.semibold, flexShrink: 1, textAlign: 'right' },
});
