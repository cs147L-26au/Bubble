// Settings · Computer apps (HE #46): choose which apps and sites count as focus.
// The Mac tracker sorts apps with built-in lists; anything you pick here wins, for your
// scores and for "Today on your computer". Choices are saved on this phone.
import { Pressable, Text, View } from 'react-native';
import { DetailHeader, Group, Note, Row, Screen } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { formatDuration } from '../../data/format';
import { colors, font, radius } from '../../theme';

type Cat = 'productive' | 'distracting' | 'neutral';
const OPTIONS: { id: Cat; label: string }[] = [
  { id: 'productive', label: 'Focus' },
  { id: 'neutral', label: 'Neutral' },
  { id: 'distracting', label: 'Distracting' },
];

export default function ComputerApps() {
  const { state, actions } = useBubble();
  const overrides = state.settings.computerOverrides ?? {};
  const since = new Date();
  since.setDate(since.getDate() - 14);
  const totals = new Map<string, { minutes: number; category: Cat }>();
  for (const r of state.computerUsage ?? []) {
    if (r.category === 'idle' || new Date(`${r.day}T12:00:00`) < since) continue;
    const name = r.site || r.app;
    const t = totals.get(name) ?? { minutes: 0, category: r.category as Cat };
    t.minutes += r.minutes;
    t.category = r.category as Cat;
    totals.set(name, t);
  }
  const apps = [...totals.entries()].sort((a, b) => b[1].minutes - a[1].minutes).slice(0, 25);

  return (
    <Screen>
      <DetailHeader title="Computer apps" />
      <Note icon="monitor">Choose what counts as focus on your computer. Focus time raises your score; distracting time lowers it; neutral doesn’t count.</Note>
      <View style={{ height: 12 }} />
      {apps.length === 0 ? (
        <Group>
          <Row label="No computer apps yet" sub="Run the Mac tracker (npm run track) and your apps show up here." />
        </Group>
      ) : (
        <Group>
          {apps.map(([name, t]) => (
            <View key={name} style={{ paddingHorizontal: 14, paddingVertical: 12, gap: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontFamily: font.medium, fontSize: 15, color: colors.ink, flex: 1 }} numberOfLines={1}>{name}</Text>
                <Text style={{ fontFamily: font.regular, fontSize: 14, color: colors.inkSoft }}>{formatDuration(Math.round(t.minutes))} · 2 wks</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }} accessibilityRole="radiogroup" accessibilityLabel={`${name} counts as`}>
                {OPTIONS.map((o) => {
                  const on = t.category === o.id;
                  return (
                    <Pressable
                      key={o.id}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                      accessibilityLabel={o.label}
                      onPress={() => actions.setComputerCategory(name, o.id)}
                      style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, borderRadius: radius.pill, backgroundColor: on ? colors.ink : colors.white }}
                    >
                      <Text style={{ fontFamily: font.medium, fontSize: 13, textAlign: 'center', color: on ? colors.white : colors.ink }}>{o.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {overrides[name] ? (
                <Pressable onPress={() => actions.setComputerCategory(name, undefined)} accessibilityRole="button" hitSlop={6}>
                  <Text style={{ fontFamily: font.regular, fontSize: 13, color: colors.inkSoft, textDecorationLine: 'underline' }}>Reset to Bubble’s default</Text>
                </Pressable>
              ) : null}
            </View>
          ))}
        </Group>
      )}
    </Screen>
  );
}
