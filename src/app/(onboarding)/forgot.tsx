// Flow 1 · Forgot your password? → Check your inbox (sends a real reset email with Supabase).
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { Button, Field, IconCard, Screen, StepHeader, Title } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { colors, type } from '../../theme';

export default function Forgot() {
  const router = useRouter();
  const { actions } = useBubble();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    setBusy(true);
    setError(null);
    const res = await actions.resetPassword(email.trim());
    setBusy(false);
    if (res.ok) setSent(true);
    else setError(res.error);
  };

  if (sent) {
    return (
      <Screen footer={<Button label="Back to log in" onPress={() => router.back()} />}>
        <StepHeader onBack={() => setSent(false)} />
        <Title title="Check your inbox" highlight="inbox" subtitle={`We sent a reset link to ${email.trim()}.`} />
        <IconCard icon="mail" />
      </Screen>
    );
  }
  return (
    <Screen footer={<Button label={busy ? 'Sending…' : 'Send reset link'} onPress={send} disabled={busy || !/\S+@\S+\.\S+/.test(email)} />}>
      <StepHeader />
      <Title title="Forgot your password?" highlight="password" subtitle="We'll help you get back to your duck." />
      <Field label="Email" value={email} onChangeText={setEmail} placeholder="alex@example.com" keyboardType="email-address" autoCapitalize="none" />
      {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}
    </Screen>
  );
}
