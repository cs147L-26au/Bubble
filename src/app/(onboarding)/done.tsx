// End of step 3 · You're all set! (D3, 2099:823). The duck sits on the page with its
// speech bubble at its top-right — the Figma has no card behind it here, like
// "Meet your duck" (step 1) — so this uses Duck directly instead of DuckCard.
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import Duck from '../../components/Duck';
import { Button, Screen, StepHeader, Title } from '../../components/ui';
import { colors, radius, type } from '../../theme';

const DUCK_SIZE = 150; // Figma: ~144 wide, centred between the title and the button
const DUCK_HEIGHT = DUCK_SIZE * (600 / 558); // the duck image's height
const STAGE = DUCK_HEIGHT + 100; // room above the duck for the speech bubble

export default function Done() {
  const router = useRouter();
  return (
    <Screen
      style={st.content}
      footer={<Button label="Let’s go!" onPress={() => router.push('/(onboarding)/tutorial')} />}
    >
      <StepHeader step={3} />
      <Title centered title="You’re all set!" highlight="set!" subtitle="Your duck is ready to help you focus!" />
      <View style={st.hero}>
        <View style={st.stage}>
          <Duck size={DUCK_SIZE} />
          <View style={st.speech}>
            <Text style={[type.small, { color: colors.ink }]}>Let’s do this!</Text>
          </View>
        </View>
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  content: { flexGrow: 1, paddingBottom: 0 },
  hero: { flexGrow: 1, justifyContent: 'center' },
  stage: { height: STAGE, alignItems: 'center', justifyContent: 'center' },
  // Same bubble as DuckCard's, anchored to the page's right edge so it sits at the duck's top-right.
  speech: {
    position: 'absolute',
    right: 18,
    // 41 above the duck's head, which is centred in the stage.
    top: (STAGE - DUCK_HEIGHT) / 2 - 41,
    maxWidth: 150,
    backgroundColor: colors.white,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
});
