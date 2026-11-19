// Flow 1 · Create your account / Welcome back. Real sign-up and log-in through Supabase Auth
// when the app has Supabase keys; local-only otherwise. Errors are shown on the screen (HE #9).
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Field, Note, RoundButton, Screen, StepHeader, Title } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { colors, type } from '../../theme';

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
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    const e = email.trim();
    try {
      const res = login ? await actions.signIn(e, password) : await actions.signUp(nameFromEmail(e), e, password);
      if (!res.ok) return setError(res.error);
      if (res.needsConfirmation) return setCheckEmail(true);
      if (login && res.onboarded) router.replace('/(tabs)');
      else router.push('/(onboarding)/start');
    } finally {
      setBusy(false);
    }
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
    <Screen style={{ paddingHorizontal: 20, gap: 24 }}>
      <RoundButton icon="chevron-left" label="Back" size={44} onPress={() => router.back()} />
      {login ? (
        <Title centered title="Welcome back" highlight="back" subtitle="Your duck is glad to see you." />
      ) : (
        <Title centered title="Create your account" highlight="account" subtitle="Make room for the things that matter." />
      )}
      <View style={{ gap: 14 }}>
        <Field compact label="Email" value={email} onChangeText={setEmail} placeholder="alex@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        <Field compact label="Password" value={password} onChangeText={setPassword} placeholder="At least 6 characters" secureTextEntry autoComplete={login ? 'password' : 'new-password'} />
        {email.length > 3 && !emailOk ? <Text style={[type.small, { color: colors.danger }]}>Enter an email like alex@example.com</Text> : null}
        {error ? <Text style={[type.small, { color: colors.danger }]} accessibilityLiveRegion="polite">{error}</Text> : null}
      </View>
      <View style={{ gap: 8 }}>
        <Button label={busy ? (login ? 'Logging in…' : 'Creating account…') : login ? 'Log In' : 'Create Account'} onPress={submit} disabled={!valid || busy} />
        {login ? (
          <Button label="Forgot Password?" kind="text" disabled={busy} onPress={() => router.push({ pathname: '/(onboarding)/forgot', params: { email: email.trim() } })} />
        ) : (
          <Button label="Already have an account? Log In" kind="text" disabled={busy} onPress={() => {
            setError(null);
            setPassword('');
            router.setParams({ mode: 'login' });
          }} />
        )}
      </View>
      {!cloud ? <Note icon="wifi-off">Offline demo mode: your account is saved on this phone only.</Note> : null}
    </Screen>
  );
}
