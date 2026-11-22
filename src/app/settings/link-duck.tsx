// Settings · Link your duck over Wi-Fi: the duck's ID and code (printed underneath) pair it to this account.
// After this, everything the duck sends (phone on/off the duck, button presses) reaches the app in realtime.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Text } from 'react-native';
import { Button, DetailHeader, Field, Note, Screen, Title } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { colors, type } from '../../theme';

export default function LinkDuck() {
  const router = useRouter();
  const { actions } = useBubble();
  const [id, setId] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const link = async () => {
    setBusy(true);
    setError(null);
    const r = await actions.linkDuck(id, code);
    setBusy(false);
    if (r.ok) router.back();
    else setError(r.error);
  };

  return (
    <Screen footer={<Button label={busy ? 'Linking…' : 'Link duck'} disabled={busy || !id.trim() || !code.trim()} onPress={link} />}>
      <DetailHeader title="Duck & device" />
      <Title title="Link your duck" highlight="duck" subtitle="Turn your duck over. Type the ID and code from the sticker." />
      <Field label="Duck ID" value={id} onChangeText={setId} placeholder="duck-001" autoCapitalize="none" autoCorrect={false} />
      <Field label="Code" value={code} onChangeText={setCode} placeholder="16 letters and numbers" autoCapitalize="none" autoCorrect={false} />
      {busy ? <ActivityIndicator color={colors.ink} style={{ marginBottom: 12 }} /> : null}
      {error ? <Text style={[type.small, { color: colors.danger, marginBottom: 12 }]}>{error}</Text> : null}
      <Note icon="wifi">Your duck needs Wi-Fi to send its signals. They show up in Bubble a moment later.</Note>
    </Screen>
  );
}
