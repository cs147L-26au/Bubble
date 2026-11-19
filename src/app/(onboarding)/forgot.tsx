import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Field, RoundButton, Screen, Title } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { colors, type } from '../../theme';

export default function Forgot() {
  const router = useRouter();
  const { actions } = useBubble();
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = /\S+@\S+\.\S+/.test(email.trim());

  const send = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await actions.resetPassword(email.trim());
      if (res.ok) setSent(true);
      else setError(res.error);
    } finally {
      setBusy(false);
    }
  };

  const message = error ? <Text style={[type.small, { color: colors.danger }]} accessibilityLiveRegion="polite">{error}</Text> : null;

  if (sent) {
    return (
      <Screen style={{ flexGrow: 1, paddingHorizontal: 20, paddingBottom: 0, gap: 16 }}>
        <RoundButton icon="chevron-left" label="Back" size={44} onPress={() => { setSent(false); setError(null); }} />
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 24 }}>
          <View style={{ width: 104, height: 104, borderRadius: 52, backgroundColor: '#FFE38A', alignItems: 'center', justifyContent: 'center' }}>
            <Feather name="mail" size={44} color={colors.ink} />
          </View>
          <Title centered title="Check your inbox" highlight="inbox" subtitle={`We sent a reset link to ${email.trim()}.`} />
          {message}
        </View>
        <View style={{ gap: 8 }}>
          <Button label="Back to Log In" onPress={() => router.back()} />
          <Button label={busy ? 'Sending…' : 'Resend Email'} kind="text" onPress={send} disabled={busy} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen style={{ paddingHorizontal: 20, gap: 24 }}>
      <RoundButton icon="chevron-left" label="Back" size={44} onPress={() => router.back()} />
      <Title centered title="Forgot your password?" highlight="password" subtitle="We’ll help you get back to your duck." />
      <Field compact label="Email" value={email} onChangeText={setEmail} placeholder="alex@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      {message}
      <Button label={busy ? 'Sending…' : 'Send Reset Link'} onPress={send} disabled={busy || !valid} />
    </Screen>
  );
}
