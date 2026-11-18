// Flow 1 · Create your account / Welcome back. Real sign-up and log-in through Supabase Auth
// when the app has Supabase keys; local-only otherwise. Errors are shown on the screen (HE #9).
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import Duck from '../../components/Duck';
import { Button, Field, Note, Screen, StepHeader, Title } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { colors, font, type } from '../../theme';

const nameFromEmail = (email: string) => {
  const raw = email.split('@')[0].split(/[._-]/)[0] || 'there';
  return raw.charAt(0).toUpperCase() + raw.slice(1);
};

export default function Account() {
  const router = useRouter();
  const { actions, cloud } = useBubble();
  const login = useLocalSearchParams<{ mode?: string }>().mode === 'login';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkEmail, setCheckEmail] = useState(false);
  const emailOk = /\S+@\S+\.\S+/.test(email.trim());
  const valid = emailOk && password.length >= 6;

  const submit = async () => {
    setBusy(true);
    setError(null);
    const e = email.trim();
    const res = login ? await actions.signIn(e, password) : await actions.signUp(nameFromEmail(e), e, password);
    setBusy(false);
    if (!res.ok) return setError(res.error);
    if (res.needsConfirmation) return setCheckEmail(true);
    if (login && res.onboarded) router.replace('/(tabs)');
    else router.push('/(onboarding)/start');
  };

  if (checkEmail) {
    return (
      <Screen footer={<Button label="I confirmed it — log in" onPress={() => router.replace({ pathname: '/(onboarding)/account', params: { mode: 'login' } })} />}>
        <StepHeader onBack={() => setCheckEmail(false)} />
        <Title title="Check your inbox" highlight="inbox" subtitle={`We sent a confirmation link to ${email.trim()}. Open it, then log in.`} />
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        <Button label={busy ? (login ? 'Logging in…' : 'Creating account…') : login ? 'Log In' : 'Continue'} onPress={submit} disabled={!valid || busy} />
      }
    >
      <StepHeader />
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          {login ? (
            <Title title="Welcome back" highlight="back" subtitle="Your duck is glad to see you." />
          ) : (
            <Title title="Create your account" highlight="account" subtitle="Make room for the things that matter." />
          )}
        </View>
        {login ? <Duck size={64} /> : null}
      </View>
      <Field label="Email" value={email} onChangeText={setEmail} placeholder="alex@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <Field label="Password" value={password} onChangeText={setPassword} placeholder="At least 6 characters" secureTextEntry autoComplete={login ? 'password' : 'new-password'} />
      {email.length > 3 && !emailOk ? <Text style={[type.small, { color: colors.danger, marginTop: -8, marginBottom: 8 }]}>Enter an email like alex@example.com</Text> : null}
      {error ? (
        <Text style={[type.small, { color: colors.danger, marginBottom: 10 }]} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      {busy ? <ActivityIndicator color={colors.ink} style={{ marginBottom: 10 }} /> : null}
      {login ? (
        <Pressable onPress={() => router.push('/(onboarding)/forgot')} accessibilityRole="link" hitSlop={8}>
          <Text style={{ fontFamily: font.medium, fontSize: 14, color: colors.ink, textDecorationLine: 'underline' }}>Forgot your password?</Text>
        </Pressable>
      ) : null}
      {!cloud ? <Note icon="wifi-off">Offline demo mode: no server keys, so your account is saved on this phone only.</Note> : null}
    </Screen>
  );
}
