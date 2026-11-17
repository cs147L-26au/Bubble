// Step 3 of 4 (part 2): when should Bubble block apps?
// Both options get equal weight (HE #6, #8). Hours are set with start/end times
// and day chips instead of tapping every hour cell (HE #36), and the chosen
// schedule is always visible as a summary (HE #20). Every choice can be undone (HE #24).

import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Note, Screen, SelectRow, StepHeader, Title } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { DAY_SHORT, formatDays, formatMinute } from '../../data/format';
import { DayOfWeek, FocusBlock } from '../../data/types';
import { colors, radius, type } from '../../theme';

type Mode = 'manual' | 'calendar';
const CALENDARS = ['School', 'Work', 'Personal'];

export default function Hours() {
  const router = useRouter();
  const { state, actions } = useBubble();
  const [mode, setMode] = useState<Mode>(state.settings.useCalendar ? 'calendar' : 'manual');
  const [blocks, setBlocks] = useState<FocusBlock[]>(
    state.settings.focusBlocks.length
      ? state.settings.focusBlocks
      : [{ id: 'b1', days: [1, 2, 3, 4, 5], startMinute: 9 * 60, endMinute: 12 * 60 }],
  );
  const [calendars, setCalendars] = useState<string[]>(['School']);

  const updateBlock = (id: string, patch: Partial<FocusBlock>) =>
    setBlocks((bs) => bs.map((b) => (b.id === id ? { ...b, ...patch } : b)));

  const valid = mode === 'calendar' ? calendars.length > 0 : blocks.length > 0 && blocks.every((b) => b.days.length > 0);

  const next = () => {
    actions.setUseCalendar(mode === 'calendar');
    actions.setFocusBlocks(mode === 'manual' ? blocks : []);
    router.push('/(onboarding)/people');
  };

  return (
    <Screen
      footer={
        <>
          <Button label="Continue" onPress={next} disabled={!valid} />
          <Button label="Decide later" kind="text" onPress={() => router.push('/(onboarding)/people')} />
        </>
      }
    >
      <StepHeader step={3} />
      <Title title="Make time for focus" subtitle="Bubble blocks your chosen apps during these hours. You can change them anytime in Settings." />

      <View style={st.options}>
        <Option icon="clock" label="Set my own hours" selected={mode === 'manual'} onPress={() => setMode('manual')} />
        <Option icon="calendar" label="Use my calendar" selected={mode === 'calendar'} onPress={() => setMode('calendar')} />
      </View>

      {mode === 'manual' ? (
        <>
          {blocks.map((b, i) => (
            <View key={b.id} style={st.block}>
              <View style={st.blockHead}>
                <Text style={type.h2}>Focus block {i + 1}</Text>
                {blocks.length > 1 ? (
                  <Pressable onPress={() => setBlocks((bs) => bs.filter((x) => x.id !== b.id))} accessibilityLabel={`Remove focus block ${i + 1}`} hitSlop={8}>
                    <Feather name="trash-2" size={18} color={colors.inkSoft} />
                  </Pressable>
                ) : null}
              </View>

              <View style={st.days}>
                {DAY_SHORT.map((d, idx) => {
                  const day = idx as DayOfWeek;
                  const on = b.days.includes(day);
                  return (
                    <Pressable
                      key={idx}
                      onPress={() => updateBlock(b.id, { days: on ? b.days.filter((x) => x !== day) : [...b.days, day] })}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      style={[st.day, on && { backgroundColor: colors.ink }]}
                    >
                      <Text style={{ color: on ? colors.white : colors.ink, fontWeight: '600' }}>{d}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <TimeRow label="Starts" minute={b.startMinute} onChange={(m) => updateBlock(b.id, { startMinute: Math.min(m, b.endMinute - 30) })} />
              <TimeRow label="Ends" minute={b.endMinute} onChange={(m) => updateBlock(b.id, { endMinute: Math.max(m, b.startMinute + 30) })} />

              <Text style={[type.caption, { marginTop: 6 }]}>
                {b.days.length ? `${formatDays(b.days)} · ${formatMinute(b.startMinute)} – ${formatMinute(b.endMinute)}` : 'Pick at least one day'}
              </Text>
            </View>
          ))}
          <Button
            label="Add another block"
            kind="secondary"
            icon="plus"
            onPress={() => setBlocks((bs) => [...bs, { id: `b${Date.now()}`, days: [1, 2, 3, 4, 5], startMinute: 14 * 60, endMinute: 16 * 60 }])}
          />
        </>
      ) : (
        <>
          <Note icon="calendar">Bubble will treat events on these calendars as focus time. (Prototype: no real calendar is connected.)</Note>
          {CALENDARS.map((c) => (
            <SelectRow
              key={c}
              label={c}
              selected={calendars.includes(c)}
              onToggle={() => setCalendars((cs) => (cs.includes(c) ? cs.filter((x) => x !== c) : [...cs, c]))}
            />
          ))}
        </>
      )}
    </Screen>
  );
}

function Option({ icon, label, selected, onPress }: { icon: keyof typeof Feather.glyphMap; label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={[st.option, selected && { borderColor: colors.ink, backgroundColor: colors.surface }]}
    >
      <Feather name={icon} size={22} color={colors.ink} />
      <Text style={[type.label, { marginTop: 8, textAlign: 'center' }]}>{label}</Text>
    </Pressable>
  );
}

function TimeRow({ label, minute, onChange }: { label: string; minute: number; onChange: (m: number) => void }) {
  const clamp = (m: number) => Math.max(0, Math.min(24 * 60 - 30, m));
  return (
    <View style={st.timeRow}>
      <Text style={type.label}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Pressable onPress={() => onChange(clamp(minute - 30))} accessibilityLabel={`${label} 30 minutes earlier`} style={st.step} hitSlop={6}>
          <Feather name="minus" size={16} color={colors.ink} />
        </Pressable>
        <Text style={[type.label, { width: 92, textAlign: 'center' }]}>{formatMinute(minute)}</Text>
        <Pressable onPress={() => onChange(clamp(minute + 30))} accessibilityLabel={`${label} 30 minutes later`} style={st.step} hitSlop={6}>
          <Feather name="plus" size={16} color={colors.ink} />
        </Pressable>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  options: { flexDirection: 'row', gap: 12, marginBottom: 20 },
  option: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 18,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.bg,
  },
  block: { backgroundColor: colors.surface, borderRadius: radius.md, padding: 16, marginBottom: 12 },
  blockHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  days: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  day: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.line,
  },
  timeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 },
  step: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
});
