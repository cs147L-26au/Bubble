// Step 3 · Apps that get through. Notification permission is asked when you continue.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Badge, Button, Check, Dialog, Group, IconName, Row, Screen, StepHeader, Title } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { ESSENTIAL } from '../../data/sampleData';

const ONBOARDING_APPS = ['phone', 'messages', 'calendar', 'maps', 'mail'];

export default function Apps() {
  const router = useRouter();
  const { state, actions } = useBubble();
  const [ids, setIds] = useState<string[]>(state.settings.allowedAppIds);
  const [ask, setAsk] = useState(false);

  return (
    <Screen footer={<Button label="Continue" onPress={() => setAsk(true)} />}>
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
              left={<Badge icon={(a.icon ?? 'bell') as IconName} size={28} />}
              label={a.id === 'phone' ? 'Phone' : a.name}
              right={<Check on={on} />}
              onPress={() => setIds((x) => (on ? x.filter((y) => y !== a.id) : [...x, a.id]))}
            />
          );
        })}
      </Group>
      <Dialog
        visible={ask}
        icon="bell"
        title="Allow notifications?"
        body="Get gentle focus reminders and updates from your duck."
        cancel="Not Now"
        confirm="Allow"
        onCancel={() => {
          setAsk(false);
          actions.setAllowedApps(ids);
          router.push('/(onboarding)/done');
        }}
        onConfirm={() => {
          setAsk(false);
          actions.setAllowedApps(ids);
          router.push('/(onboarding)/done');
        }}
      />
    </Screen>
  );
}
