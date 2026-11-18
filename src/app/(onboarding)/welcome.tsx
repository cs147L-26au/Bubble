// Flow 1 · Welcome
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Button, DuckCard, Screen, Title } from '../../components/ui';
import { colors, font, type } from '../../theme';

export default function Welcome() {
  const router = useRouter();
  return (
    <Screen
      footer={
        <>
          <Button label="Create Account" onPress={() => router.push('/(onboarding)/account')} />
          <Button label="I already have an account" kind="text" onPress={() => router.push({ pathname: '/(onboarding)/account', params: { mode: 'login' } })} />
        </>
      }
    >
      <View style={{ height: 24 }} />
      <DuckCard height={300} size={170} say="Hi! I'm your focus buddy.">
        <Text style={st.wordmark} accessibilityRole="header">
          bubble
        </Text>
      </DuckCard>
      <View style={{ height: 12 }} />
      <Title big title="A little less scrolling. A little more you." highlight="you" />
      <Text style={[type.body, { marginTop: -10 }]}>Meet Bubble, your friendly focus companion.</Text>
    </Screen>
  );
}

const st = StyleSheet.create({
  wordmark: {
    position: 'absolute',
    top: 22,
    fontFamily: font.bold,
    fontSize: 34,
    color: colors.white,
    letterSpacing: 1,
    textShadowColor: 'rgba(200,170,90,0.45)',
    textShadowRadius: 6,
    textShadowOffset: { width: 0, height: 1 },
  },
});
