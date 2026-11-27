// Settings · Change password (S9b in the Figma). Supabase checks the current password by
// signing in again, then stores the new one.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Button, DetailHeader, Field, Screen } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { colors, type } from '../../theme';

export default function ChangePassword() {
  const router = useRouter();
  const { actions, cloud } = useBubble();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const longEnough = next.length >= 8;
  const matches = next === again;
  const valid = current.length > 0 && longEnough && matches && !busy;

  const save = async () => {
    if (!valid) return;
    setBusy(true);
    setError(null);
    const res = await actions.updatePassword(next, current);
    setBusy(false);
    if (!res.ok) return setError(res.error);
    router.back();
  };

  return (
    <Screen footer={<Button label={busy ? 'Saving…' : 'Save password'} disabled={!valid} onPress={save} />}>
      <DetailHeader title="Change password" />
      <Field compact label="Current password" value={current} onChangeText={setCurrent} placeholder="Your password now" secureTextEntry autoComplete="current-password" />
      <View style={{ height: 14 }} />
      <Field compact label="New password" value={next} onChangeText={setNext} placeholder="Your new password" secureTextEntry autoComplete="new-password" />
      <View style={{ height: 14 }} />
      <Field compact label="Confirm new password" value={again} onChangeText={setAgain} placeholder="Type it once more" secureTextEntry autoComplete="new-password" />
      <Text style={[type.small, { marginTop: 10 }]}>At least 8 characters.</Text>
      {!cloud ? <Text style={[type.small, { marginTop: 6 }]}>Cloud accounts only — add Supabase keys in .env to change a password.</Text> : null}
      {!matches && again.length > 0 ? <Text style={[type.small, { color: colors.danger, marginTop: 6 }]}>The two new passwords don’t match.</Text> : null}
      {error ? <Text style={[type.small, { color: colors.danger, marginTop: 6 }]} accessibilityLiveRegion="polite">{error}</Text> : null}
    </Screen>
  );
}
