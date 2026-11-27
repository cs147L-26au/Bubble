// Step 2 · Focus hours by calendar: pick the provider (C3 "Choose your calendar"), confirm
// access in the "Allow calendar access?" dialog, then choose which calendars Bubble plans
// around (C4 "Calendar connected", with the Tomorrow preview). Opened from Settings the same
// screens keep the older S5b/S5c layout, which the new Figma left unchanged.
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import AppIcon from '../../components/AppIcon';
import { Badge, Button, Check, Dialog, Group, IconCard, IconName, Note, Row, Screen, StepHeader, Title, useInSettings } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { CALENDARS } from '../../data/sampleData';
import { colors, font, radius, type } from '../../theme';

/** C3 · the calendar apps Bubble can link to (brand art is not in the bundle). */
const PROVIDERS: { id: string; name: string; sub: string; icon: IconName }[] = [
  { id: 'apple', name: 'Apple Calendar', sub: 'Includes accounts on this iPhone', icon: 'calendar' },
  { id: 'google', name: 'Google Calendar', sub: 'Sign in with Google', icon: 'globe' },
  { id: 'outlook', name: 'Outlook', sub: 'Sign in with Microsoft', icon: 'mail' },
];

/** C4 · Tomorrow's preview: a real event, Bubble's suggestion, and lunch (copy from the Figma). */
const TOMORROW: { time: string; title: string; sub: string; suggested?: boolean }[] = [
  { time: '9 AM', title: 'CS 147 lecture', sub: '9:00 – 10:20 AM' },
  { time: '10:30', title: 'Focus · 90 min', sub: 'Suggested by Bubble', suggested: true },
  { time: '12 PM', title: 'Lunch with Maya', sub: '12:00 – 1:00 PM' },
];

export default function Calendar() {
  const router = useRouter();
  const { state, actions } = useBubble();
  const inSettings = useInSettings();
  const [connected, setConnected] = useState(state.settings.useCalendar);
  const [ask, setAsk] = useState(false);
  const [provider, setProvider] = useState(PROVIDERS[0].id);
  const [ids, setIds] = useState<string[]>(state.settings.calendarIds);

  const chosen = PROVIDERS.find((p) => p.id === provider) ?? PROVIDERS[0];

  /** Leave the screen with the boxes the user ticked (Wizard of Oz: no real calendar is read). */
  const save = () => {
    actions.setUseCalendar(true);
    actions.setCalendars(ids);
  };

  const access = (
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
  );

  if (!connected && !inSettings) {
    return (
      <Screen
        footer={
          <>
            <Button label={`Connect ${chosen.name}`} onPress={() => setAsk(true)} />
            <Button label="Set hours myself instead" kind="text" onPress={() => router.push('/(onboarding)/schedule')} />
          </>
        }
      >
        <StepHeader step={2} />
        <Title title="Choose your calendar" subtitle="Pick the calendar you use. You'll link it next." />
        <Text style={[type.label, { fontSize: 14, marginBottom: 8 }]}>Choose a calendar</Text>
        <Group>
          {PROVIDERS.map((p) => (
            <Row
              key={p.id}
              role="checkbox"
              selected={p.id === provider}
              left={p.id === 'apple' ? <AppIcon id="calendar" size={30} /> : <Badge icon={p.icon} size={30} bg={colors.white} />}
              label={p.name}
              sub={p.sub}
              right={<Check on={p.id === provider} />}
              onPress={() => setProvider(p.id)}
            />
          ))}
        </Group>
        <View style={st.privacy}>
          <Feather name="lock" size={14} color={colors.inkSoft} />
          <Text style={[type.small, { flex: 1 }]}>Bubble only sees when you&apos;re busy, never event names, guests, or locations.</Text>
        </View>
        {access}
      </Screen>
    );
  }

  if (!connected) {
    return (
      <Screen
        footer={
          <>
            <Button label="Continue" wide onPress={() => setAsk(true)} />
            <Button label="Not Now" kind="text" onPress={() => router.back()} />
          </>
        }
      >
        <StepHeader />
        <Title title="Connect your calendar" highlight="calendar" subtitle="Bubble can suggest focus time around your events." />
        <IconCard icon="calendar" />
        <Note icon="calendar">Requested access: read event times from the calendars you select. Choose Continue to see the permission dialog.</Note>
        {access}
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        inSettings ? (
          <>
            <Button
              label="Set Manual Hours Too"
              wide
              onPress={() => {
                save();
                router.push('/settings/schedule' as never);
              }}
            />
            <Button
              label="Continue"
              kind="text"
              onPress={() => {
                save();
                router.back();
              }}
            />
          </>
        ) : (
          <Button
            label="Next: Set focus times"
            onPress={() => {
              save();
              router.push('/(onboarding)/schedule');
            }}
          />
        )
      }
    >
      <StepHeader step={inSettings ? undefined : 2} />
      <Title
        title="Calendar connected"
        highlight="connected"
        subtitle={inSettings ? 'Choose calendars to use. You can also set manual hours.' : 'Choose which calendars Bubble should plan around.'}
      />
      <Group>
        {CALENDARS.map((c) => {
          const on = ids.includes(c.id);
          return (
            <Row
              key={c.id}
              role="checkbox"
              selected={on}
              left={<Badge icon="calendar" size={inSettings ? 26 : 30} bg={inSettings ? 'transparent' : colors.white} />}
              label={c.name}
              right={<Check on={on} />}
              onPress={() => setIds((x) => (on ? x.filter((y) => y !== c.id) : [...x, c.id]))}
            />
          );
        })}
      </Group>
      {inSettings ? null : <TomorrowPreview />}
    </Screen>
  );
}

/** C4 · the butter "Tomorrow" card with the found focus block. */
function TomorrowPreview() {
  return (
    <View style={st.tomorrow}>
      <View style={st.tomorrowHead}>
        <Text style={{ fontFamily: font.semibold, fontSize: 15, color: colors.ink }}>Tomorrow</Text>
        <View style={st.chip}>
          <Text style={st.chipText}>1 focus block found</Text>
        </View>
      </View>
      {TOMORROW.map((slot) => (
        <View key={slot.title} style={st.slot}>
          <Text style={[type.small, { fontSize: 12, width: 44 }]}>{slot.time}</Text>
          <View style={[st.slotCard, slot.suggested && st.slotSuggested]}>
            <Text style={{ fontFamily: font.semibold, fontSize: 14, color: colors.ink }}>{slot.title}</Text>
            <Text style={[type.small, { fontSize: 12 }]}>{slot.sub}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const st = StyleSheet.create({
  privacy: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 2, paddingRight: 8 },
  tomorrow: { backgroundColor: colors.butter, borderRadius: radius.md, padding: 14, gap: 8, marginBottom: 14 },
  tomorrowHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  chip: { backgroundColor: colors.white, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5 },
  chipText: { fontFamily: font.semibold, fontSize: 11, color: colors.ink },
  slot: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  slotCard: { flex: 1, backgroundColor: colors.white, borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 9 },
  slotSuggested: { backgroundColor: colors.butterDeep, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.marker },
});
