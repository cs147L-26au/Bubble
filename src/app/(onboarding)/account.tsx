// Step 1 of 4: create account (prototype: nothing leaves the phone).
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, Screen, StepHeader, Title } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { colors, radius, type } from '../../theme';

export default function Account() {
  const router = useRouter();
  const { state, actions } = useBubble();
  const [name, setName] = useState(state.user?.name ?? '');
  const [email, setEmail] = useState(state.user?.email ?? '');
  const [password, setPassword] = useState('');

  const emailOk = /^\S+@\S+\.\S+$/.test(email.trim());
  const canContinue = name.trim().length > 0 && emailOk && password.length >= 6;

  const next = () => {
    actions.createAccount(name.trim(), email.trim());
    router.push('/(onboarding)/pair');
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen footer={<Button label="Continue" onPress={next} disabled={!canContinue} />}>
        <StepHeader step={1} />
        <Title title="Create your account" subtitle="So your duck and your settings are saved." />

        <Field label="Your name" value={name} onChangeText={setName} placeholder="Aditi" autoCapitalize="words" />
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          placeholder="you@stanford.edu"
          keyboardType="email-address"
          autoCapitalize="none"
          error={email.length > 3 && !emailOk ? 'Check your email address' : undefined}
        />
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          placeholder="At least 6 characters"
          secureTextEntry
          error={password.length > 0 && password.length < 6 ? 'Use at least 6 characters' : undefined}
        />
      </Screen>
    </KeyboardAvoidingView>
  );
}

function Field({
  label,
  error,
  ...props
}: { label: string; error?: string } & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={[type.label, { marginBottom: 6 }]}>{label}</Text>
      <TextInput
        {...props}
        accessibilityLabel={label}
        placeholderTextColor={colors.inkMuted}
        style={[st.input, error ? { borderColor: colors.danger } : null]}
      />
      {error ? <Text style={[type.caption, { color: colors.danger, marginTop: 4 }]}>{error}</Text> : null}
    </View>
  );
}

const st = StyleSheet.create({
  input: {
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 16,
    color: colors.ink,
  },
});
