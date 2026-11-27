// Settings · Duck's name (S10 in the Figma): the duck, one field with a 16-character limit,
// the day the duck was adopted, and Save.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import Duck from '../../components/Duck';
import { Bubbles, Button, DetailHeader, Screen } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { colors, font, radius, type } from '../../theme';

const MAX = 16;

/** "Adopted Nov 26, 2026" — the duck's pairing day when we know it, otherwise the account's. */
function adopted(deviceAt: string | null | undefined, accountAt: string | undefined): string {
  const raw = deviceAt ?? accountAt;
  const d = raw ? new Date(raw) : new Date();
  const when = Number.isNaN(d.getTime()) ? new Date() : d;
  return `Adopted ${when.toLocaleString('en-US', { month: 'short' })} ${when.getDate()}, ${when.getFullYear()}`;
}

export default function DuckName() {
  const router = useRouter();
  const { state, health, actions } = useBubble();
  const [name, setName] = useState(state.duck.name);
  const [busy, setBusy] = useState(false);
  const trimmed = name.trim();
  const changed = trimmed.length > 0 && trimmed !== state.duck.name;

  return (
    <Screen footer={<Button label="Save" disabled={!changed || busy} onPress={() => { setBusy(true); actions.setDuckName(trimmed); router.back(); }} />}>
      <DetailHeader title="Duck’s name" />
      <View style={st.stage}>
        <Bubbles />
        <Duck look={health.mood} size={130} />
      </View>
      <Text style={[type.label, { fontSize: 14, marginBottom: 8 }]}>Your duck’s name</Text>
      <View style={st.field}>
        <TextInput
          value={name}
          onChangeText={(t) => setName(t.slice(0, MAX))}
          placeholder="Pip"
          placeholderTextColor={colors.inkMuted}
          maxLength={MAX}
          autoCapitalize="words"
          returnKeyType="done"
          accessibilityLabel="Your duck’s name"
          style={st.input}
        />
        <Text style={[type.small, { fontSize: 12 }]}>{name.length}/{MAX}</Text>
      </View>
      <Text style={[type.small, { marginTop: 10 }]}>{adopted(state.device?.lastSeenAt ?? null, state.user?.createdAt)}</Text>
    </Screen>
  );
}

const st = StyleSheet.create({
  stage: { height: 210, backgroundColor: colors.butter, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginBottom: 18 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: 18, paddingHorizontal: 18, borderWidth: 1, borderColor: colors.line },
  input: { flex: 1, paddingVertical: 15, fontFamily: font.regular, fontSize: 15, color: colors.ink },
});
