// Step 2 · Focus hours by calendar: pick the provider (C3 "Choose your calendar"), confirm
// access in the "Allow calendar access?" dialog, then choose which calendars Bubble plans
// around (C4 "Calendar connected", with the Tomorrow preview). Opened from Settings the same
// screens keep the older S5b/S5c layout, which the new Figma left unchanged.
//
// Real data: "Allow" shows the iOS calendar sheet, the list is the phone's calendars (Apple Calendar
// includes iCloud, Google and Outlook accounts added in iOS Settings), and the Tomorrow preview plans
// focus blocks from tomorrow's free time. Bubble reads event times only, never titles (device.ts).
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import * as Linking from 'expo-linking';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import AppIcon from '../../components/AppIcon';
import { Badge, Button, Check, Dialog, Group, IconCard, IconName, Note, Row, Screen, StepHeader, Title, useInSettings } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { blockLabel, Busy, busyTimes, planFocusBlocks, sampleBusy } from '../../data/device';
import { formatMinute } from '../../data/format';
import { CALENDARS } from '../../data/sampleData';
import { FocusBlock } from '../../data/types';
import { colors, font, radius, type } from '../../theme';

/** C3 · the calendar apps Bubble can link to (brand art is not in the bundle). */
const PROVIDERS: { id: string; name: string; sub: string; icon: IconName }[] = [
  { id: 'apple', name: 'Apple Calendar', sub: 'Includes accounts on this iPhone', icon: 'calendar' },
  { id: 'google', name: 'Google Calendar', sub: 'Sign in with Google', icon: 'globe' },
  { id: 'outlook', name: 'Outlook', sub: 'Sign in with Microsoft', icon: 'mail' },
];


export default function Calendar() {
  const router = useRouter();
  const { state, actions } = useBubble();
  const inSettings = useInSettings();
  const [connected, setConnected] = useState(state.settings.useCalendar);
  const [ask, setAsk] = useState(false);
  const [denied, setDenied] = useState(false);
  const [busy, setBusy] = useState(false);
  const calendars = state.phoneCalendars ?? CALENDARS;
  const [provider, setProvider] = useState(PROVIDERS[0].id);
  const [ids, setIds] = useState<string[]>(state.settings.calendarIds);

  const chosen = PROVIDERS.find((p) => p.id === provider) ?? PROVIDERS[0];

  // First time the phone's calendars arrive, tick them all (people untick work or shared calendars).
  useEffect(() => {
    if (connected && ids.length === 0 && state.phoneCalendars?.length) setIds(state.phoneCalendars.map((c) => c.id));
  }, [connected, state.phoneCalendars]); // eslint-disable-line react-hooks/exhaustive-deps

  const deniedNote = denied ? (
    <View style={st.denied}>
      <Note icon="calendar">Bubble can’t see your calendar. Allow it in iOS Settings, or set your focus hours yourself.</Note>
      <Button label="Open iOS Settings" small kind="white" onPress={() => { void Linking.openSettings().catch(() => {}); }} />
    </View>
  ) : null;
  const loading = busy ? <ActivityIndicator color={colors.ink} style={{ marginVertical: 12 }} /> : null;

  // Opened again later (Settings): refresh the phone's calendars without asking (access was given before).
  useEffect(() => {
    if (connected) void actions.syncCalendars(false);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /** Leave the screen with the calendars the user ticked. Today's focus blocks are planned from them (BubbleStore). */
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
      onConfirm={async () => {
        setAsk(false);
        setBusy(true);
        const p = await actions.syncCalendars(true);
        setBusy(false);
        if (p !== 'granted') {
          setDenied(true);
          return;
        }
        setDenied(false);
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
        {loading}
        {deniedNote}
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
        {loading}
        {deniedNote}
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
        {calendars.length === 0 ? <Row label="No calendars on this phone" sub="Add one in the Calendar app, or set hours yourself." /> : null}
        {calendars.map((c) => {
          const on = ids.includes(c.id);
          return (
            <Row
              key={c.id}
              role="checkbox"
              selected={on}
              left={<Badge icon="calendar" size={inSettings ? 26 : 30} bg={inSettings ? 'transparent' : colors.white} />}
              label={c.name}
              sub={(c as { account?: string }).account}
              right={<Check on={on} />}
              onPress={() => setIds((x) => (on ? x.filter((y) => y !== c.id) : [...x, c.id]))}
            />
          );
        })}
      </Group>
      {inSettings ? null : <TomorrowPreview ids={ids} />}
    </Screen>
  );
}

/** C4 · the butter "Tomorrow" card: tomorrow's busy times and the focus blocks Bubble found between them. */
function TomorrowPreview({ ids }: { ids: string[] }) {
  const [plan, setPlan] = useState<{ busy: Busy[]; blocks: FocusBlock[]; sample: boolean } | null>(null);
  const key = ids.join(',');
  useEffect(() => {
    let live = true;
    const day = new Date();
    day.setDate(day.getDate() + 1);
    const from = new Date(day);
    from.setHours(0, 0, 0, 0);
    const to = new Date(from);
    to.setDate(to.getDate() + 1);
    busyTimes(ids, from, to).then((real) => {
      if (!live) return;
      const busy = real ?? sampleBusy(day); // no calendar readable (web / nothing ticked): the Figma's sample day
      setPlan({ busy, blocks: planFocusBlocks(day, busy), sample: !real });
    });
    return () => {
      live = false;
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!plan) return <ActivityIndicator color={colors.ink} style={{ marginVertical: 12 }} />;
  const minuteOf = (d: Date) => d.getHours() * 60 + d.getMinutes();
  const rows = [
    ...plan.busy
      .filter((b) => minuteOf(b.start) < 18 * 60 && minuteOf(b.end) > 8 * 60)
      .map((b) => ({ at: minuteOf(b.start), title: 'Busy', sub: `${formatMinute(minuteOf(b.start))} – ${formatMinute(minuteOf(b.end))}`, suggested: false })),
    ...plan.blocks.map((b) => ({ at: b.startMinute, title: `Focus · ${b.endMinute - b.startMinute} min`, sub: `${blockLabel(b)} · Suggested by Bubble`, suggested: true })),
  ].sort((a, b) => a.at - b.at);
  const n = plan.blocks.length;
  return (
    <View style={st.tomorrow}>
      <View style={st.tomorrowHead}>
        <Text style={{ fontFamily: font.semibold, fontSize: 15, color: colors.ink }}>Tomorrow</Text>
        <View style={st.chip}>
          <Text style={st.chipText}>{n === 0 ? 'No free block found' : `${n} focus block${n === 1 ? '' : 's'} found`}</Text>
        </View>
      </View>
      {rows.length === 0 ? <Text style={type.small}>Nothing on your calendar between 8 AM and 6 PM.</Text> : null}
      {rows.map((slot) => (
        <View key={`${slot.at}-${slot.title}`} style={st.slot}>
          <Text style={[type.small, { fontSize: 12, width: 44 }]}>{slot.at % 60 === 0 ? formatMinute(slot.at).replace(':00', '') : formatMinute(slot.at).slice(0, -3)}</Text>
          <View style={[st.slotCard, slot.suggested && st.slotSuggested]}>
            <Text style={{ fontFamily: font.semibold, fontSize: 14, color: colors.ink }}>{slot.title}</Text>
            <Text style={[type.small, { fontSize: 12 }]}>{slot.sub}</Text>
          </View>
        </View>
      ))}
      {plan.sample ? <Text style={[type.small, { fontSize: 11 }]}>Sample day shown. Your real calendar appears on the phone app.</Text> : null}
    </View>
  );
}

const st = StyleSheet.create({
  denied: { gap: 10, marginTop: 12, alignItems: 'flex-start' },
  privacy: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 2, paddingRight: 8 },
  tomorrow: { backgroundColor: colors.butter, borderRadius: radius.md, padding: 14, gap: 8, marginBottom: 14 },
  tomorrowHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  chip: { backgroundColor: colors.white, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5 },
  chipText: { fontFamily: font.semibold, fontSize: 11, color: colors.ink },
  slot: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  slotCard: { flex: 1, backgroundColor: colors.white, borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 9 },
  slotSuggested: { backgroundColor: colors.butterDeep, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.marker },
});
