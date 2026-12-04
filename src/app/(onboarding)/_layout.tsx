import { Stack } from 'expo-router';
import { OnboardingContactsProvider } from '../../components/OnboardingContactsState';
import { colors } from '../../theme';

export default function OnboardingLayout() {
  return (
    <OnboardingContactsProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'slide_from_right' }} />
    </OnboardingContactsProvider>
  );
}
