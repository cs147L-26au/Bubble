// Step 3 · Apps that get through (D2, 2067:1760).
import { useRouter } from 'expo-router';
import AppIcon from '../../components/AppIcon';
import { Button, Check, Group, Row, Screen, StepHeader, Title } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { ESSENTIAL } from '../../data/sampleData';

const ONBOARDING_APPS = ['phone', 'messages', 'calendar', 'maps', 'mail'];

export default function Apps() {
  const router = useRouter();
  const { state, actions } = useBubble();
  const ids = state.settings.allowedAppIds;

  return (
    <Screen footer={<Button label="Next" onPress={() => router.push('/(onboarding)/people')} />}>
      <StepHeader step={3} />
      <Title title="Apps that get through" highlight="through" subtitle="Allow essential notifications while the rest stays quiet." />
      <Group>
        {ESSENTIAL.filter((a) => ONBOARDING_APPS.includes(a.id)).map((a) => {
          const on = ids.includes(a.id);
          return (
            <Row
              key={a.id}
              role="checkbox"
              selected={on}
              left={<AppIcon id={a.id} />}
              label={a.id === 'phone' ? 'Phone' : a.name}
              right={<Check on={on} square />}
              onPress={() => actions.setAllowedApps(on ? ids.filter((id) => id !== a.id) : [...ids, a.id])}
            />
          );
        })}
      </Group>
    </Screen>
  );
}
