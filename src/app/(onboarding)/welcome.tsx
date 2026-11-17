import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import Duck from '../../components/Duck';
import { Button, Screen } from '../../components/ui';
import { colors, radius, type } from '../../theme';

export default function Welcome() {
  const router = useRouter();
  return (
    <Screen
      scroll={false}
      footer={
        <>
          <Button label="Get started" onPress={() => router.push('/(onboarding)/account')} />
          <Button label="I already have an account" kind="text" onPress={() => router.push('/(onboarding)/account')} />
        </>
      }
    >
      <View style={st.hero}>
        <Duck look="healthy" size={170} />
      </View>
      {/* Solid wordmark, readable on any background (HE #12). One spelling everywhere: "Bubble" (HE #4). */}
      <Text style={st.logo} accessibilityRole="header">
        Bubble
      </Text>
      <Text style={[type.hero, { marginTop: 8 }]}>
        A duck that <Text style={type.heroBold}>thrives</Text> when you focus.
      </Text>
      <Text style={[type.body, { marginTop: 12 }]}>
        Block what distracts you, keep the people who matter, and watch your duck grow happier as you build calmer habits.
      </Text>
    </Screen>
  );
}

const st = StyleSheet.create({
  hero: {
    backgroundColor: colors.hero,
    borderRadius: radius.lg,
    height: 260,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 28,
  },
  logo: { fontSize: 20, fontWeight: '800', color: colors.ink, letterSpacing: 0.5 },
});
