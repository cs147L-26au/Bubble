// Flow 1 · Before we start: the four setup steps up front (HE #9, #15)
import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import Duck from '../../components/Duck';
import { Badge, Button, Group, Screen, StepHeader, Title } from '../../components/ui';
import { type } from '../../theme';

const STEPS = ['Meet and pair your duck', 'Choose apps and focus hours', 'Choose who can get through', "Learn your duck's healthy habits"];

export default function Start() {
  const router = useRouter();
  return (
    <Screen footer={<Button label="Let's go" onPress={() => router.push('/(onboarding)/pair')} />}>
      <StepHeader />
      <Title title="Before we start" highlight="start" subtitle="A few small steps to make Bubble yours." />
      <Group>
        {STEPS.map((s, i) => (
          <View key={s} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 }}>
            <Badge letter={String(i + 1)} size={28} />
            <Text style={[type.label, { fontSize: 14 }]}>{s}</Text>
          </View>
        ))}
      </Group>
      <View style={{ alignItems: 'center', marginTop: 24 }}>
        <Duck size={110} />
      </View>
    </Screen>
  );
}
