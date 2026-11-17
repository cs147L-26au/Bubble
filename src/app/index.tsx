// Entry: send new users to onboarding, everyone else to Home.
import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { useBubble } from '../data/BubbleStore';
import { colors } from '../theme';

export default function Index() {
  const { ready, state } = useBubble();
  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
        <ActivityIndicator color={colors.ink} />
      </View>
    );
  }
  return <Redirect href={state.onboardingComplete ? '/(tabs)' : '/(onboarding)/welcome'} />;
}
