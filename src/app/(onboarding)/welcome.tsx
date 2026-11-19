import { useRouter } from 'expo-router';
import { Image, StyleSheet, View } from 'react-native';
import { Button, Screen, Title } from '../../components/ui';

export default function Welcome() {
  const router = useRouter();

  return (
    <Screen style={st.content}>
      <Image source={require('../../../assets/bubble-wordmark.png')} style={st.logo} resizeMode="cover" accessibilityLabel="Bubble" />
      <View style={st.hero}>
        <Image source={require('../../../assets/duck/welcome-duck.png')} style={st.duck} resizeMode="contain" />
      </View>
      <Title centered title="Focus feels better together." highlight="together" subtitle="Meet Bubble, your friendly focus companion." />
      <View style={st.actions}>
        <Button label="Create Account" onPress={() => router.push('/(onboarding)/account')} />
        <Button label="Log In" kind="text" onPress={() => router.push({ pathname: '/(onboarding)/account', params: { mode: 'login' } })} />
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 0, gap: 16 },
  logo: { width: 163, height: 70, alignSelf: 'center' },
  hero: { flex: 1, minHeight: 180, alignItems: 'center', justifyContent: 'center' },
  duck: { width: 270, maxWidth: '100%', height: 180 },
  actions: { gap: 8 },
});
