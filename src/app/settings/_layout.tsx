import { Stack } from 'expo-router';
import { colors } from '../../theme';

// Editors opened from the Settings tab. They reuse the onboarding screens in "Save" mode.
export default function SettingsLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />;
}
