// Step 1 · Meet & pair your duck. Each state looks different (HE #1):
// intro → Allow Bluetooth? → looking (rings) → found (name tag) → paired (check), or can't find (grey).
// Opened from Settings it becomes "Pair another duck" and returns to Settings.

import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { Button, Dialog, DuckCard, Screen, StepHeader, Title, useInSettings } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { colors } from '../../theme';

type Phase = 'intro' | 'searching' | 'found' | 'paired' | 'lost';

export default function Pair() {
  const router = useRouter();
  const { actions } = useBubble();
  const inSettings = useInSettings();
  const [phase, setPhase] = useState<Phase>(inSettings ? 'searching' : 'intro');
  const [askBluetooth, setAskBluetooth] = useState(false);

  useEffect(() => {
    if (phase !== 'searching') return;
    const t = setTimeout(() => setPhase('found'), 3000); // Wizard of Oz: always finds the duck
    return () => clearTimeout(t);
  }, [phase]);

  const onward = () => (inSettings ? router.back() : router.push('/(onboarding)/block'));
  const pair = () => {
    actions.setDuckConnection('paired');
    setPhase('paired');
  };

  const copy: Record<Phase, { title: string; hl: string; sub: string }> = {
    intro: { title: 'Meet your duck', hl: 'duck', sub: 'A little companion for healthier focus habits.' },
    searching: {
      title: inSettings ? 'Pair another duck' : 'Looking for your duck…',
      hl: 'duck',
      sub: inSettings ? 'Keep the duck you want to pair nearby.' : 'Keep your duck nearby while we look.',
    },
    found: { title: 'We found your duck!', hl: 'duck', sub: 'Bubble Duck is ready to be your focus buddy.' },
    paired: { title: "You're paired!", hl: '', sub: 'You and your duck are ready for a fresh start.' },
    lost: { title: "Can't find your duck?", hl: 'duck', sub: "That's okay. Bring it closer and try again." },
  };
  const c = copy[phase];

  const footer =
    phase === 'intro' ? (
      <>
        <Button label="Start Pairing" onPress={() => setAskBluetooth(true)} />
        <Button label="Set up without the duck for now" kind="text" onPress={onward} />
      </>
    ) : phase === 'searching' ? (
      <>
        <Button label="Connect to Duck" onPress={() => {}} disabled />
        <Button label="Can't find my duck?" kind="text" onPress={() => setPhase('lost')} />
      </>
    ) : phase === 'found' ? (
      <Button label="Pair This Duck" onPress={pair} />
    ) : phase === 'paired' ? (
      <Button label={inSettings ? 'Done' : 'Continue'} onPress={onward} />
    ) : (
      <>
        <Button label="Try Again" onPress={() => setPhase('searching')} />
        <Button label={inSettings ? 'Not now' : 'Set up without the duck for now'} kind="text" onPress={onward} />
      </>
    );

  return (
    <Screen footer={footer}>
      <StepHeader step={inSettings ? undefined : 1} />
      <Title title={c.title} highlight={c.hl} subtitle={c.sub} />
      <DuckCard
        height={230}
        size={phase === 'searching' ? 110 : 150}
        look={phase === 'lost' ? 'sick' : phase === 'searching' ? 'searching' : 'healthy'}
        grey={phase === 'lost'}
        badge={phase === 'found' ? 'BUBBLE DUCK' : undefined}
        check={phase === 'paired'}
      >
        {phase === 'searching' ? <Rings /> : null}
      </DuckCard>
      <Dialog
        visible={askBluetooth}
        icon="bluetooth"
        title="Allow Bluetooth?"
        body="Bubble uses Bluetooth to find and pair with your nearby duck."
        cancel="Not Now"
        confirm="Allow"
        onCancel={() => setAskBluetooth(false)}
        onConfirm={() => {
          setAskBluetooth(false);
          setPhase('searching');
        }}
      />
    </Screen>
  );
}

/** Soft rings pulsing out from the duck while searching. */
function Rings() {
  const p = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(p, { toValue: 1, duration: 2200, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [p]);
  return (
    <>
      {[0, 0.33, 0.66].map((offset) => {
        const v = Animated.modulo(Animated.add(p, offset), 1);
        return (
          <Animated.View
            key={offset}
            style={[
              st.ring,
              { opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.6] }) }] },
            ]}
          />
        );
      })}
    </>
  );
}

const st = StyleSheet.create({
  ring: { position: 'absolute', width: 180, height: 180, borderRadius: 90, borderWidth: 1.5, borderColor: colors.white },
});
