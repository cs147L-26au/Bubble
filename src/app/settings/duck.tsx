// Settings · Duck & device: status, pair another duck, disconnect (asks first).
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Badge, Button, Chevron, DetailHeader, Dialog, DuckCard, Group, Row, Screen } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { colors, font } from '../../theme';

export default function DuckDevice() {
  const router = useRouter();
  const { state, actions } = useBubble();
  const [ask, setAsk] = useState(false);
  const paired = state.duck.connection === 'paired';
  return (
    <Screen footer={paired ? <Button label="Disconnect duck" kind="secondary" onPress={() => setAsk(true)} /> : undefined}>
      <DetailHeader title="Duck & device" />
      <DuckCard height={230} size={130} look={paired ? 'healthy' : 'sick'} grey={!paired}>
        <View style={{ position: 'absolute', left: 16, bottom: 14 }}>
          <Text style={{ fontFamily: font.semibold, fontSize: 15, color: colors.ink }}>Duck</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: paired ? colors.indigo : colors.inkMuted }} />
            <Text style={{ fontFamily: font.regular, fontSize: 11, color: colors.inkSoft }}>{paired ? 'Connected' : 'Not connected'}</Text>
          </View>
        </View>
      </DuckCard>
      <Group>
        <Row left={<Badge icon="bluetooth" size={28} />} label={paired ? 'Pair another duck' : 'Pair your duck'} right={<Chevron />} onPress={() => router.push('/settings/pair')} />
      </Group>
      <Dialog
        visible={ask}
        icon="bluetooth"
        title="Disconnect your duck?"
        body="You'll need to pair it again to use it with Bubble."
        confirm="Disconnect"
        onCancel={() => setAsk(false)}
        onConfirm={() => {
          actions.setDuckConnection('unpaired');
          setAsk(false);
        }}
      />
    </Screen>
  );
}
