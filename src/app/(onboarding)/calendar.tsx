// Step 2 · Connect your calendar → Allow calendar access? → Calendar connected (pick calendars).
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { Badge, Button, Check, Dialog, Group, IconCard, Note, Row, Screen, StepHeader, Title, useInSettings } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { CALENDARS } from '../../data/sampleData';
import { type } from '../../theme';

export default function Calendar() {
  const router = useRouter();
  const { state, actions } = useBubble();
  const inSettings = useInSettings();
  const [connected, setConnected] = useState(state.settings.useCalendar);
  const [ask, setAsk] = useState(false);
  const [ids, setIds] = useState<string[]>(state.settings.calendarIds);

  const done = (manualToo: boolean) => {
    actions.setUseCalendar(true);
    actions.setCalendars(ids);
    if (manualToo) router.push(inSettings ? '/settings/schedule' : '/(onboarding)/schedule');
    else if (inSettings) router.back();
    else router.push('/(onboarding)/people');
  };

  if (!connected) {
    return (
      <Screen footer={<Button label="Continue" onPress={() => setAsk(true)} />}>
        <StepHeader step={inSettings ? undefined : 2} />
        <Title title="Connect your calendar" highlight="calendar" subtitle="Bubble can suggest focus time around your events." />
        <IconCard icon="calendar" />
        <Note icon="calendar">Requested access: read event times from the calendars you select. Choose Continue to see the permission dialog.</Note>
        <Dialog
          visible={ask}
          icon="calendar"
          title="Allow calendar access?"
          body="Use event times from your selected calendars to help plan focus time."
          cancel="Not Now"
          confirm="Allow"
          onCancel={() => setAsk(false)}
          onConfirm={() => {
            setAsk(false);
            setConnected(true);
          }}
        />
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        <>
          <Button label="Continue" onPress={() => done(false)} disabled={ids.length === 0} />
          <Button label="Set Manual Hours Too" kind="secondary" onPress={() => done(true)} />
        </>
      }
    >
      <StepHeader step={inSettings ? undefined : 2} />
      <Title title="Calendar connected" highlight="connected" subtitle="Choose calendars to use. You can also set manual hours." />
      <Group>
        {CALENDARS.map((c) => {
          const on = ids.includes(c.id);
          return (
            <Row
              key={c.id}
              role="checkbox"
              selected={on}
              left={<Badge icon="calendar" size={26} bg="transparent" />}
              label={c.name}
              right={<Check on={on} />}
              onPress={() => setIds((x) => (on ? x.filter((y) => y !== c.id) : [...x, c.id]))}
            />
          );
        })}
      </Group>
      <Text style={type.small}>Prototype: no real calendar is read.</Text>
    </Screen>
  );
}
