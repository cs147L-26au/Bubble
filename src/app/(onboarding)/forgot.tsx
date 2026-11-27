import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Button, Field, RoundButton, Screen, Title } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { colors, type } from '../../theme';

export default function Forgot() {
  const router = useRouter();
  const { actions } = useBubble();
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [sent, setSent] = useState(false);
  const [resent, setResent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = /\S+@\S+\.\S+/.test(email.trim());

  const send = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    setResent(false);
    try {
      const res = await actions.resetPassword(email.trim());
      if (res.ok) {
        setSent(true);
        if (sent) setResent(true);
      }
      else setError(res.error);
    } finally {
      setBusy(false);
    }
  };

  const message = error ? <Text style={[type.small, { color: colors.danger }]} accessibilityLiveRegion="polite">{error}</Text> : null;

  if (sent) {
    return (
      <Screen style={{ flexGrow: 1, paddingHorizontal: 20, paddingBottom: 0, gap: 16 }}>
        <RoundButton icon="chevron-left" label="Back" size={44} onPress={() => { setSent(false); setResent(false); setError(null); }} />
        {resent ? <View style={{ position: 'absolute', top: 62, alignSelf: 'center', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: colors.ink }}><Text style={[type.small, { color: colors.white }]} accessibilityLiveRegion="polite">Email sent again</Text></View> : null}
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 24 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Set a new password" accessibilityHint="Continue after opening your reset link." onPress={() => router.push({ pathname: '/(onboarding)/new-password', params: { email: email.trim() } })} style={{ width: 104, height: 104, borderRadius: 52, backgroundColor: colors.marker, alignItems: 'center', justifyContent: 'center' }}>
            <Feather name="mail" size={44} color={colors.ink} />
          </Pressable>
          <Title centered title="Check your inbox" highlight="inbox" subtitle={`We sent a reset link to\n${email.trim()}.`} />
          {message}
        </View>
        <View style={{ gap: 8 }}>
          <Button label="Back to Log In" onPress={() => router.replace({ pathname: '/(onboarding)/account', params: { mode: 'login' } })} />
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
