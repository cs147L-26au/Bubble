// Flow 1 · Before we start: the four setup steps up front (HE #9, #15)
import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import { Badge, Button, Group, RoundButton, Screen, Title } from '../../components/ui';
import { colors, type } from '../../theme';

const STEPS = ['Meet and pair your duck', 'Choose apps and focus hours', 'Choose who can get through', 'Learn what keeps your duck happy'];

export default function Start() {
  const router = useRouter();
  return (
    <Screen style={{ paddingHorizontal: 20, gap: 24 }}>
      <RoundButton icon="chevron-left" label="Back" size={44} onPress={() => router.back()} />
      <Title title="Before we start" highlight="start" subtitle="A few small steps to make Bubble yours." />
      <Group style={{ borderRadius: 24, marginBottom: 0, paddingHorizontal: 2 }}>
        {STEPS.map((s, i) => (
          <View key={s} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 14 }}>
            <Badge letter={String(i + 1)} size={34} bg={colors.marker} />
            <Text style={[type.body, { color: colors.ink, flex: 1 }]}>{s}</Text>
          </View>
        ))}
      </Group>
      <Button label="Let’s set up Bubble" onPress={() => router.push('/(onboarding)/pair')} />
    </Screen>
  );
}
