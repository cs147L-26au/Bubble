// Settings · Duck & device: link the physical duck (Supabase duck_devices), its status, unlink (asks first).
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Badge, Button, Chevron, DetailHeader, Dialog, DuckCard, Group, Note, Row, Screen } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { colors, font, type } from '../../theme';

/** "Online" if the duck checked in within 5 minutes. */
function seen(lastSeenAt: string | null): { online: boolean; text: string } {
  if (!lastSeenAt) return { online: false, text: 'Waiting for your duck to check in' };
  const mins = Math.round((Date.now() - new Date(lastSeenAt).getTime()) / 60_000);
  if (mins < 5) return { online: true, text: 'Online' };
  if (mins < 60) return { online: false, text: `Last seen ${mins} min ago` };
  const h = Math.round(mins / 60);
  return { online: false, text: h < 48 ? `Last seen ${h} h ago` : `Last seen ${Math.round(h / 24)} days ago` };
}

export default function DuckDevice() {
  const router = useRouter();
  const { state, actions, cloud } = useBubble();
  const [ask, setAsk] = useState(false);
  const device = state.device ?? null;
  const paired = state.duck.connection === 'paired';
  const status = device ? seen(device.lastSeenAt) : null;
  const linkRow = cloud && state.user?.cloud ? (
    <Row left={<Badge icon="wifi" size={28} />} label="Link your duck over Wi-Fi" sub="Use the ID and code under your duck" right={<Chevron />} onPress={() => router.push('/settings/link-duck')} />
  ) : null;

  // S8c · No duck connected: the grey card, the explanation, and one way forward.
  if (!paired && !device) {
    return (
      <Screen footer={<Button label="Try demo pairing" wide onPress={() => router.push('/settings/pair')} />}>
        <DetailHeader title="Duck & device" />
        <DuckCard height={230} size={130} grey />
        <Text style={[type.h2, { textAlign: 'center', marginBottom: 8 }]}>No duck connected</Text>
        <Text style={[type.body, { textAlign: 'center', color: colors.inkSoft }]}>
          Blocking still works on your phone. Link a physical duck over Wi-Fi to use its button and receive its activity data.
        </Text>
        {linkRow ? (
          <Group style={{ marginTop: 18 }}>
            {linkRow}
          </Group>
        ) : null}
      </Screen>
    );
  }

  return (
    <Screen footer={paired ? <Button label="Disconnect duck" kind="secondary" onPress={() => setAsk(true)} /> : undefined}>
      <DetailHeader title="Duck & device" />
      <DuckCard height={230} size={130} look={paired ? 'healthy' : 'okay'} grey={!paired}>
        <View style={{ position: 'absolute', left: 16, bottom: 14 }}>
          <Text style={{ fontFamily: font.semibold, fontSize: 15, color: colors.ink }}>{device?.name ?? state.duck.name}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: (status ? status.online : paired) ? colors.indigo : colors.inkMuted }} />
            <Text style={{ fontFamily: font.regular, fontSize: 11, color: colors.inkSoft }}>{status ? status.text : paired ? 'Demo paired' : 'Not connected'}</Text>
          </View>
        </View>
      </DuckCard>
      {device ? (
        <Group>
          <Row left={<Badge icon="hash" size={28} />} label="Duck ID" right={<Text style={{ fontFamily: font.semibold, color: colors.ink }}>{device.id}</Text>} />
          <Row left={<Badge icon="battery" size={28} />} label="Battery" right={<Text style={{ fontFamily: font.semibold, color: colors.ink }}>{device.battery === null ? '—' : `${device.battery}%`}</Text>} />
        </Group>
      ) : (
        <Group>
          {linkRow}
          <Row left={<Badge icon="search" size={28} />} label={paired ? 'Pair another demo duck' : 'Try demo pairing'} right={<Chevron />} onPress={() => router.push('/settings/pair')} />
        </Group>
      )}
      {device ? <Note icon="moon">Rest your phone on your duck at night and during breaks. Press its button to start or end a focus session.</Note> : null}
      <Dialog
        visible={ask}
        icon="link-2"
        title="Disconnect your duck?"
        body="You'll need to pair it again to use it with bubble."
        confirm="Disconnect"
        confirmDanger
        onCancel={() => setAsk(false)}
        onConfirm={async () => {
          setAsk(false);
          if (device) await actions.unlinkDuck();
          else actions.setDuckConnection('unpaired');
        }}
      />
    </Screen>
  );
}
