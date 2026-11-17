// How your duck works: three numbered cards, each with a different duck (HE #13),
// skippable, and a single "done" moment (HE #21). Recovery is framed positively (HE #60).

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Duck, { DuckLook } from '../../components/Duck';
import { Button, Screen, StepHeader } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { colors, radius, type } from '../../theme';

const CARDS: { look: DuckLook; bg: string; title: string; body: string }[] = [
  {
    look: 'healthy',
    bg: colors.butter,
    title: 'Focus keeps your duck healthy',
    body: 'Time spent away from blocked apps during focus hours raises your duck’s health.',
  },
  {
    look: 'okay',
    bg: colors.lavender,
    title: 'Rest counts too',
    body: 'Breaks between focus blocks keep your duck happy. Bubble never scores your sleep.',
  },
  {
    look: 'sick',
    bg: colors.peach,
    title: 'Off days are okay',
    body: 'If your duck droops, one good focus session starts its recovery. Recent days matter most.',
  },
];

export default function Tutorial() {
  const router = useRouter();
  const { state, actions } = useBubble();
  const [i, setI] = useState(0);
  const card = CARDS[i];
  const last = i === CARDS.length - 1;

  const finish = () => {
    actions.completeOnboarding();
    router.replace('/(tabs)');
  };

  return (
    <Screen
      scroll={false}
      footer={
        <>
          <Button label={last ? `Meet ${state.duck.name}` : 'Next'} onPress={last ? finish : () => setI(i + 1)} />
          {!last ? <Button label="Skip tutorial" kind="text" onPress={finish} /> : null}
        </>
      }
    >
      <StepHeader onBack={i > 0 ? () => setI(i - 1) : undefined} />
      <View style={[st.card, { backgroundColor: card.bg }]}>
        <Text style={st.num}>{i + 1}</Text>
        <Duck look={card.look} size={150} />
      </View>
      <Text style={type.caption}>
        How your duck works · {i + 1} of {CARDS.length}
      </Text>
      <Text style={[type.title, { marginTop: 6 }]} accessibilityRole="header">
        {card.title}
      </Text>
      <Text style={[type.body, { marginTop: 8 }]}>{card.body}</Text>
    </Screen>
  );
}

const st = StyleSheet.create({
  card: { borderRadius: radius.lg, height: 280, alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  num: { position: 'absolute', top: 16, left: 20, fontSize: 28, fontWeight: '700', color: colors.ink },
});
