// Step 2 · Blocking times: the list of focus blocks, tap a row to edit it (the block editor
// below). The Figma draws this step as a Mon–Sun hour grid, but the app deliberately uses an
// editable block list instead (commit "changed blocking times design"), so C5's header copy,
// footer buttons and "Save your schedule?" dialog follow the frames and the editor stays.
import DateTimePicker from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge, Button, Chevron, Dialog, Group, Row, Screen, StepHeader, Title, useInSettings } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { DAY_NAME, formatDays, formatMinute } from '../../data/format';
import { DayOfWeek, FocusBlock } from '../../data/types';
import { colors, radius, type } from '../../theme';

const WEEKDAYS: DayOfWeek[] = [1, 2, 3, 4, 5];
const DAYS: DayOfWeek[] = [...WEEKDAYS, 6, 0];
const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

type TimeField = 'startMinute' | 'endMinute';

function blockTime(block: FocusBlock) {
  const overnight = block.endMinute < block.startMinute && block.endMinute !== 0;
  return `${formatMinute(block.startMinute)} – ${formatMinute(block.endMinute)}${overnight ? ' (next day)' : ''}`;
}

export default function Schedule() {
  const router = useRouter();
  const { state, actions } = useBubble();
  const inSettings = useInSettings();
  const [blocks, setBlocks] = useState(state.settings.focusBlocks);
  const [draft, setDraft] = useState<FocusBlock | null>(null);
  const [ask, setAsk] = useState(false);

  const next = () => {
    if (inSettings) router.back();
    else router.push('/(onboarding)/apps');
  };

  /** Save + leave, once the "Save your schedule?" dialog is confirmed. */
  const commit = () => {
    setAsk(false);
    actions.setFocusBlocks(blocks);
    next();
  };

  const addBlock = () => setDraft({
    id: `b-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    days: WEEKDAYS,
    startMinute: 9 * 60,
    endMinute: 10 * 60,
  });

  const footer = inSettings ? (
    <>
      <Button label="Save" wide onPress={() => setAsk(true)} />
      <Button label={state.settings.useCalendar ? 'Manage calendars' : 'Connect your calendar'} kind="text" onPress={() => router.push('/settings/calendar' as never)} />
    </>
  ) : (
    <>
      <Button label="Save Schedule" onPress={() => setAsk(true)} disabled={blocks.length === 0} />
      {blocks.length === 0 ? <Button label="Set up later" kind="text" onPress={commit} /> : null}
    </>
  );

  return (
    <Screen footer={footer}>
      <StepHeader step={inSettings ? undefined : 2} />
      <Title title="Blocking times" highlight="times" subtitle="Tap a time to choose when bubble blocks your apps." />
      {blocks.length > 0 ? (
        <Group>
          {blocks.map((block) => (
            <Row key={block.id} left={<Badge icon="clock" size={28} />} label={blockTime(block)} sub={formatDays(block.days)} right={<Chevron />} onPress={() => setDraft(block)} />
          ))}
        </Group>
      ) : null}
      <Button label="Add time block" kind="secondary" icon="plus" onPress={addBlock} />
      {draft ? (
        <BlockEditor
          initial={draft}
          onCancel={() => setDraft(null)}
          onSave={(block) => {
            setBlocks((current) => current.some((item) => item.id === block.id)
              ? current.map((item) => item.id === block.id ? block : item)
              : [...current, block]);
            setDraft(null);
          }}
          onDelete={blocks.some((block) => block.id === draft.id) ? () => {
            setBlocks((current) => current.filter((item) => item.id !== draft.id));
            setDraft(null);
          } : undefined}
        />
      ) : null}
      <Dialog
        visible={ask}
        icon="clock"
        title="Save your schedule?"
        body="bubble will block your selected apps during these hours."
        cancel="Cancel"
        confirm="Save"
        onCancel={() => setAsk(false)}
        onConfirm={commit}
      />
    </Screen>
  );
}

function BlockEditor({ initial, onSave, onDelete, onCancel }: {
  initial: FocusBlock;
  onSave: (block: FocusBlock) => void;
  onDelete?: () => void;
  onCancel: () => void;
}) {
  const [block, setBlock] = useState(initial);
  const [field, setField] = useState<TimeField | null>(null);
  const sameTime = block.startMinute === block.endMinute;

  return (
    <Modal transparent animationType="fade" onRequestClose={onCancel}>
      <SafeAreaView style={st.overlay}>
        <View style={st.panel} accessibilityViewIsModal>
          <ScrollView keyboardShouldPersistTaps="handled" canCancelContentTouches={field === null} contentContainerStyle={st.editor}>
            <Text accessibilityRole="header" style={type.h2}>{onDelete ? 'Edit time block' : 'Add time block'}</Text>
            <Group>
              <Row label="Start" sub={formatMinute(block.startMinute)} right={<Chevron />} onPress={() => setField(field === 'startMinute' ? null : 'startMinute')} />
              {field === 'startMinute' ? <TimePicker value={block.startMinute} onChange={(minute) => setBlock({ ...block, startMinute: minute })} /> : null}
              <Row label="End" sub={formatMinute(block.endMinute)} right={<Chevron />} onPress={() => setField(field === 'endMinute' ? null : 'endMinute')} />
              {field === 'endMinute' ? <TimePicker value={block.endMinute} onChange={(minute) => setBlock({ ...block, endMinute: minute })} /> : null}
            </Group>
            {sameTime ? <Text style={[type.small, { color: colors.danger }]} accessibilityLiveRegion="polite">Choose a different end time.</Text> : null}
            {block.endMinute < block.startMinute ? <Text style={type.small}>This block ends the next day.</Text> : null}

            <Text style={type.label}>Repeat on</Text>
            <View style={st.days}>
              {DAYS.map((day) => (
                <Choice key={day} label={DAY_NAME[day]} selected={block.days.includes(day)} onPress={() => setBlock((current) => ({
                  ...current,
                  days: current.days.includes(day) ? current.days.filter((item) => item !== day) : [...current.days, day],
                }))} />
              ))}
            </View>
            <View style={st.choices}>
              <Choice label="Weekdays" selected={block.days.length === 5 && WEEKDAYS.every((day) => block.days.includes(day))} onPress={() => setBlock({ ...block, days: WEEKDAYS })} />
              <Choice label="Every day" selected={block.days.length === 7} onPress={() => setBlock({ ...block, days: DAYS })} />
            </View>
            {onDelete ? <Button label="Delete block" kind="text" tone="danger" onPress={onDelete} /> : null}
          </ScrollView>
          <View style={st.actions}>
            <View style={st.action}><Button label="Cancel" kind="secondary" onPress={onCancel} /></View>
            <View style={st.action}><Button label="Save block" disabled={sameTime || block.days.length === 0} onPress={() => onSave(block)} /></View>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

function TimePicker({ value, onChange }: { value: number; onChange: (minute: number) => void }) {
  const hour = Math.floor(value / 60) % 24;
  const minute = value % 60;
  const pm = hour >= 12;

  if (Platform.OS === 'ios') {
    return (
      <DateTimePicker
        accessibilityLabel="Choose time"
        display="spinner"
        mode="time"
        locale="en-US"
        minuteInterval={30}
        timeZoneName="UTC"
        themeVariant="light"
        value={new Date(Date.UTC(2000, 0, 1, hour, minute))}
        onValueChange={(_, date) => onChange(date.getUTCHours() * 60 + date.getUTCMinutes())}
        style={st.wheel}
      />
    );
  }

  return (
    <View style={st.picker}>
      <View style={st.hourGrid} accessibilityLabel="Hour">
        {HOURS.map((item) => <Choice key={item} label={String(item)} selected={hour % 12 === item % 12} onPress={() => onChange((item % 12 + (pm ? 12 : 0)) * 60 + minute)} />)}
      </View>
      <View style={st.choices}>
        <Choice label=":00" selected={minute === 0} onPress={() => onChange(hour * 60)} />
        <Choice label=":30" selected={minute === 30} onPress={() => onChange(hour * 60 + 30)} />
        <Choice label="AM" selected={!pm} onPress={() => onChange((hour % 12) * 60 + minute)} />
        <Choice label="PM" selected={pm} onPress={() => onChange((hour % 12 + 12) * 60 + minute)} />
      </View>
    </View>
  );
}

function Choice({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={[st.choice, selected && st.selected]}>
      <Text style={[type.small, { color: selected ? colors.white : colors.ink }]}>{label}</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.scrim },
  panel: { maxHeight: '94%', backgroundColor: colors.white, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  editor: { padding: 20, gap: 12 },
  actions: { flexDirection: 'row', paddingHorizontal: 20, paddingBottom: 12, gap: 8 },
  action: { flex: 1 },
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  wheel: { alignSelf: 'stretch', height: 180 },
  picker: { padding: 12, gap: 8 },
  hourGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  choice: { minWidth: 40, minHeight: 44, paddingHorizontal: 7, borderRadius: radius.sm, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  selected: { backgroundColor: colors.ink },
});
