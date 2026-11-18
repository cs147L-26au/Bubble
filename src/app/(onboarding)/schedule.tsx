// Step 2 · Blocking times: tap hours on a weekly grid (as in the Figma), then confirm.
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Dialog, Screen, StepHeader, Title, useInSettings } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { DayOfWeek, FocusBlock } from '../../data/types';
import { colors, font, type } from '../../theme';

const DAYS: { d: DayOfWeek; label: string }[] = [
  { d: 1, label: 'Mon' }, { d: 2, label: 'Tue' }, { d: 3, label: 'Wed' }, { d: 4, label: 'Thu' },
  { d: 5, label: 'Fri' }, { d: 6, label: 'Sat' }, { d: 0, label: 'Sun' },
];
const HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17];
const hourLabel = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? 'AM' : 'PM'}`;
const key = (d: number, h: number) => `${d}-${h}`;

function cellsFromBlocks(blocks: FocusBlock[]): Set<string> {
  const s = new Set<string>();
  for (const b of blocks) for (const d of b.days) for (const h of HOURS) if (h * 60 >= b.startMinute && h * 60 < b.endMinute) s.add(key(d, h));
  return s;
}
function blocksFromCells(cells: Set<string>): FocusBlock[] {
  const out: FocusBlock[] = [];
  for (const { d } of DAYS) {
    let start: number | null = null;
    for (const h of [...HOURS, 99]) {
      const on = cells.has(key(d, h));
      if (on && start === null) start = h;
      if (!on && start !== null) {
        out.push({ id: `b-${d}-${start}`, days: [d], startMinute: start * 60, endMinute: h === 99 ? 18 * 60 : h * 60 });
        start = null;
      }
    }
  }
  return out;
}

export default function Schedule() {
  const router = useRouter();
  const { state, actions } = useBubble();
  const inSettings = useInSettings();
  const initial = useMemo(() => cellsFromBlocks(state.settings.focusBlocks), [state.settings.focusBlocks]);
  const [cells, setCells] = useState<Set<string>>(initial);
  const [confirm, setConfirm] = useState(false);

  const toggle = (k: string) =>
    setCells((prev) => {
      const next = new Set(prev);
      next.has(k) ? next.delete(k) : next.add(k);
      return next;
    });

  const save = () => {
    setConfirm(false);
    actions.setFocusBlocks(blocksFromCells(cells));
    if (inSettings) router.back();
    else router.push('/(onboarding)/people');
  };

  return (
    <Screen footer={<Button label={inSettings ? 'Save' : 'Save Schedule'} onPress={() => setConfirm(true)} disabled={cells.size === 0} />}>
      <StepHeader step={inSettings ? undefined : 2} />
      <Title title="Blocking times" highlight="times" subtitle="Tap a time to choose when Bubble blocks your apps." />

      <View style={st.row}>
        <Text style={[st.hour, { fontSize: 9 }]}>PST</Text>
        {DAYS.map((x) => (
          <Text key={x.d} style={st.dayLabel}>
            {x.label}
          </Text>
        ))}
      </View>
      {HOURS.map((h) => (
        <View key={h} style={st.row}>
          <Text style={st.hour}>{hourLabel(h)}</Text>
          {DAYS.map(({ d, label }) => {
            const on = cells.has(key(d, h));
            return (
              <Pressable
                key={d}
                onPress={() => toggle(key(d, h))}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`${label} ${hourLabel(h)}`}
                style={[st.cell, on && st.cellOn]}
              />
            );
          })}
        </View>
      ))}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }}>
        <View style={[st.cellOn, { width: 14, height: 14, borderRadius: 4, borderWidth: 1.5 }]} />
        <Text style={[type.small, { fontSize: 12 }]}>Blocked time</Text>
      </View>

      <Dialog
        visible={confirm}
        icon="clock"
        title="Save your schedule?"
        body="Bubble will block your selected apps during these hours."
        confirm="Save"
        onCancel={() => setConfirm(false)}
        onConfirm={save}
      />
    </Screen>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 5 },
  hour: { width: 34, fontFamily: font.regular, fontSize: 10, color: colors.inkSoft },
  dayLabel: { flex: 1, textAlign: 'center', fontFamily: font.medium, fontSize: 11, color: colors.ink },
  cell: { flex: 1, height: 30, borderRadius: 7, backgroundColor: colors.card },
  cellOn: { backgroundColor: colors.butterDeep, borderWidth: 2, borderColor: colors.ink },
});
