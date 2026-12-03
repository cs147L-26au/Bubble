// Flow 1 · Create your account / Welcome back. Real sign-up and log-in through Supabase Auth
// when the app has Supabase keys; local-only otherwise. Errors are shown on the screen (HE #9).
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Field, Note, RoundButton, Screen, Title } from '../../components/ui';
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
  const [resent, setResent] = useState(false);
  const [wrongPassword, setWrongPassword] = useState(false);
  const emailOk = /\S+@\S+\.\S+/.test(email.trim());
  const valid = emailOk && password.length >= 6;

  const submit = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    const e = email.trim();
    try {
      const res = login ? await actions.signIn(e, password) : await actions.signUp(nameFromEmail(e), e, password);
      if (!res.ok) {
        if (login) {
          setPassword('');
          const rejected = /invalid.*credentials|wrong.*password|invalid.*password/i.test(res.error);
          setWrongPassword(rejected);
          setError(rejected ? 'That password doesn’t match. Try again or reset it.' : res.error);
        } else setError(res.error);
        return;
      }
      if (res.needsConfirmation) return setCheckEmail(true);
      if (login && res.onboarded) router.replace('/(tabs)');
      else router.push('/(onboarding)/start');
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setResent(false);
    try {
      const res = await actions.resendConfirmation(email.trim());
      if (res.ok) setResent(true);
      else setError(res.error);
    } finally {
      setBusy(false);
    }
  };

  if (checkEmail) {
    return (
      <Screen style={{ flexGrow: 1, paddingHorizontal: 20, paddingBottom: 0, gap: 16 }}>
        <RoundButton icon="chevron-left" label="Back" size={44} onPress={() => { setCheckEmail(false); setError(null); setResent(false); }} />
        {resent ? <View style={{ position: 'absolute', top: 62, alignSelf: 'center', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: colors.ink }}><Text style={[type.small, { color: colors.white }]} accessibilityLiveRegion="polite">Email sent again</Text></View> : null}
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 24 }}>
          <View style={{ width: 104, height: 104, borderRadius: 52, backgroundColor: colors.marker, alignItems: 'center', justifyContent: 'center' }}>
            <Feather name="mail" size={44} color={colors.ink} />
          </View>
          <Title centered title="Check your inbox" highlight="inbox" subtitle={`We sent a confirmation link to\n${email.trim()}.`} />
          {error ? <Text style={[type.small, { color: colors.danger }]} accessibilityLiveRegion="polite">{error}</Text> : null}
        </View>
        <View style={{ gap: 8 }}>
          <Button label="Back to Log In" onPress={() => { setCheckEmail(false); setPassword(''); setError(null); setWrongPassword(false); router.setParams({ mode: 'login' }); }} />
          <Button label={busy ? 'Sending…' : 'Resend Email'} kind="text" disabled={busy} onPress={resend} />
        </View>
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
        <Field compact label="Password" value={password} onChangeText={(value) => { setPassword(value); if (wrongPassword) { setWrongPassword(false); setError(null); } }} placeholder="At least 6 characters" secureTextEntry autoComplete={login ? 'password' : 'new-password'} style={wrongPassword ? { borderWidth: 1, borderColor: colors.danger } : undefined} />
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
