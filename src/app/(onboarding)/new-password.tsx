// Flow 1 · Recovery links land here; keep session/validation failures visible instead of implying a save.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Field, RoundButton, Screen, Title } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { colors, type } from '../../theme';

export default function NewPassword() {
  const router = useRouter();
  const { email } = useLocalSearchParams<{ email?: string }>();
  const { actions } = useBubble();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = password.length >= 8 && password === confirmation;
  const mismatch = confirmation.length > 0 && password !== confirmation;

  const save = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await actions.updatePassword(password);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.replace({ pathname: '/(onboarding)/account', params: { mode: 'login' } });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen style={{ paddingHorizontal: 20, gap: 24 }}>
      <RoundButton icon="chevron-left" label="Back" size={44} onPress={() => router.back()} />
      <Title centered title="Set a new password" subtitle={email ? `For ${email}` : undefined} />
      <View style={{ gap: 14 }}>
        <Field compact label="New password" value={password} onChangeText={setPassword} placeholder="At least 8 characters." secureTextEntry autoCapitalize="none" autoComplete="new-password" editable={!busy} />
        <Field compact label="Confirm new password" value={confirmation} onChangeText={setConfirmation} placeholder="Re-enter your new password" secureTextEntry autoCapitalize="none" autoComplete="new-password" editable={!busy} onSubmitEditing={save} />
        {password.length > 0 && password.length < 8 ? <Text style={type.small} accessibilityLiveRegion="polite">At least 8 characters.</Text> : null}
        {mismatch ? <Text style={[type.small, { color: colors.danger }]} accessibilityLiveRegion="polite">Passwords don’t match.</Text> : null}
        {error ? <Text style={[type.small, { color: colors.danger }]} accessibilityLiveRegion="polite">{error}</Text> : null}
      </View>
      <Button label={busy ? 'Saving…' : 'Save and log in'} onPress={save} disabled={!valid || busy} />
    </Screen>
  );
}
