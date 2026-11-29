// Step 3 · Apps that get through (D2, 2067:1760). "Finish Setup" is the last step of
// setup, so it asks the notification permission (D2 · Allow notifications?, 2067:1818)
// before handing over to "You're all set!". The dialog is a soft ask: "Allow" then shows the
// real iOS notification prompt (reminders before blocked hours, session done); either answer carries on.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import AppIcon from '../../components/AppIcon';
import { Button, Check, Dialog, Group, Row, Screen, StepHeader, Title } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { ESSENTIAL } from '../../data/sampleData';

const ONBOARDING_APPS = ['phone', 'messages', 'calendar', 'maps', 'mail'];

export default function Apps() {
  const router = useRouter();
  const { state, actions } = useBubble();
  const [ids, setIds] = useState<string[]>(state.settings.allowedAppIds);
  const [ask, setAsk] = useState(false);

  return (
    <Screen footer={<Button label="Finish Setup" onPress={() => setAsk(true)} />}>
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
        onConfirm={async () => {
          setAsk(false);
          actions.setAllowedApps(ids);
          await actions.allowNotifications();
          router.push('/(onboarding)/done');
        }}
      />
    </Screen>
  );
}
