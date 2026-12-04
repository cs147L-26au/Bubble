// Flow 8 · Progress: Week / Month / 3 months, comparing to the period before.
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BarCard } from '../../components/Charts';
import { TAB_BAR_SPACE } from '../../components/TabBar';
import { Badge, IconName, Title } from '../../components/ui';
import { dailyFocus, useBubble } from '../../data/BubbleStore';
import { HealthDay } from '../../data/types';
import { bestStreak } from '../../data/duckHealth';
import { formatDuration } from '../../data/format';
import { colors, font, radius, type } from '../../theme';

type Range = 'week' | 'month' | '3months';
/** Bar labels: "45m", "2.5h". */
const formatShort = (m: number) => (m >= 60 ? `${Math.round(m / 6) / 10}h` : `${Math.round(m)}m`);
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
/** Average of one score over some days, rounded (0 when there are no days). */
const avg = (days: HealthDay[], key: 'score' | 'focus' | 'rest') => (days.length ? Math.round(sum(days.map((h) => h[key])) / days.length) : 0);
const pct = (a: number, b: number) => (b ? Math.round(((a - b) / b) * 100) : 0);
const monthName = (offset: number) => {
  const d = new Date();
  d.setMonth(d.getMonth() - offset);
  return d.toLocaleDateString('en-US', { month: 'long' });
};

export default function Progress() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state, health, healthYesterday, history } = useBubble();
  const [range, setRange] = useState<Range>('week');
  const days = dailyFocus(state.sessions, 120);
  // HE #41: the score cards follow the period on screen (its average vs the period before), not today vs yesterday.
  const hist = useMemo(() => history(90), [history]); // oldest first, today last
  const dow = (new Date().getDay() + 6) % 7; // Monday = 0
  const [cur, prev] =
    range === 'week'
      ? [hist.slice(hist.length - 1 - dow), hist.slice(hist.length - 8 - dow, hist.length - 7)] // this week so far vs the same days last week
      : range === 'month'
        ? [hist.slice(-28), hist.slice(-56, -28)] // last 4 weeks vs the 4 weeks before
        : [hist.slice(-30), hist.slice(0, 30)]; // last 30 days vs 60–90 days ago, like the chart

  let headline: string, hl: string, total: number, totalLabel: string, chart: React.ComponentProps<typeof BarCard>, vs: string;
  if (range === 'week') {
    const thisW = days.slice(days.length - 1 - dow);
    const lastW = days.slice(days.length - 8 - dow, days.length - 1 - dow);
    const lastSoFar = sum(lastW.slice(0, thisW.length));
    const p = pct(sum(thisW), lastSoFar);
    headline = `You focused ${Math.abs(p)}% ${p >= 0 ? 'more' : 'less'} than last week`;
    hl = `${Math.abs(p)}% ${p >= 0 ? 'more' : 'less'}`;
    total = sum(thisW);
    totalLabel = 'focused so far this week';
    vs = 'avg. this week vs last week';
    const values = Array.from({ length: 7 }, (_, i) => thisW[i] ?? 0);
    chart = { values, ghost: lastW, labels: ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((l, i) => (i === dow ? 'Today' : l)), highlightLast: false };
  } else if (range === 'month') {
    const weeks = [3, 2, 1, 0].map((w) => sum(days.slice(days.length - 7 * (w + 1), days.length - 7 * w)));
    const prev = [7, 6, 5, 4].map((w) => sum(days.slice(days.length - 7 * (w + 1), days.length - 7 * w)));
    const p = pct(sum(weeks), sum(prev));
    headline = `You focused ${Math.abs(p)}% ${p >= 0 ? 'more' : 'less'} than the 4 weeks before`;
    hl = `${Math.abs(p)}% ${p >= 0 ? 'more' : 'less'}`;
    total = sum(weeks);
    totalLabel = 'focused in the last 4 weeks';
    vs = 'avg. vs the 4 weeks before';
    chart = { values: weeks, ghost: prev, labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'] };
  } else {
    const months = [2, 1, 0].map((m) => sum(days.slice(days.length - 30 * (m + 1), days.length - 30 * m)) / 4.3);
    const p = pct(months[2], months[0]);
    headline = `${Math.abs(p)}% ${p >= 0 ? 'more' : 'less'} focus a week since ${monthName(2)}`;
    hl = `${Math.abs(p)}% ${p >= 0 ? 'more' : 'less'}`;
    total = Math.round(months[2]);
    totalLabel = 'average focus per week';
    vs = `avg. ${monthName(0).slice(0, 3)} vs ${monthName(2).slice(0, 3)}`;
    chart = { values: months.map(Math.round), labels: [2, 1, 0].map((m) => monthName(m).slice(0, 3)) };
  }

  const d = (a: number, b: number) => a - b;
  const prefix = range === 'week' ? '' : 'Avg. ';
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingHorizontal: 22, paddingTop: insets.top + 14, paddingBottom: TAB_BAR_SPACE }} showsVerticalScrollIndicator={false}>
      <Text style={[type.small, { marginBottom: 4 }]}>Your progress</Text>
      {/* HE #43: the headline keeps the same height in every range, so the chart and cards don't jump. */}
      <View style={{ minHeight: 76, justifyContent: 'flex-start' }}>
        <Title title={headline} highlight={hl} />
      </View>
      <View style={st.seg} accessibilityRole="tablist">
        {(['week', 'month', '3months'] as Range[]).map((r) => (
          <Pressable key={r} onPress={() => setRange(r)} accessibilityRole="tab" accessibilityState={{ selected: range === r }} style={[st.segBtn, range === r && { backgroundColor: colors.ink }]}>
            <Text style={{ fontFamily: font.medium, fontSize: 13, color: range === r ? colors.white : colors.ink }}>{r === 'week' ? 'Week' : r === 'month' ? 'Month' : '3 months'}</Text>
          </Pressable>
        ))}
      </View>

      <BarCard {...chart} height={100} format={formatShort} unit="">
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 6 }}>
          <Text style={[type.stat, { fontSize: 30 }]}>{formatDuration(total)}</Text>
          <Text style={[type.small, { fontSize: 11, marginBottom: 6 }]}>{totalLabel}</Text>
        </View>
      </BarCard>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <Text style={type.h2}>Your scores</Text>
        <Text style={[type.small, { fontSize: 12 }]}>{vs}</Text>
      </View>
      <View style={st.grid}>
        <Score icon="heart" label={`${prefix}duck health`.replace(/^./, (c) => c.toUpperCase())} value={`${avg(cur, 'score')}`} delta={d(avg(cur, 'score'), avg(prev, 'score'))} onPress={() => router.push('/home/health')} />
        <Score icon="target" label={`${prefix}focus`.replace(/^./, (c) => c.toUpperCase())} value={`${avg(cur, 'focus')}`} delta={d(avg(cur, 'focus'), avg(prev, 'focus'))} onPress={() => router.push('/home/focus')} />
        <Score icon="moon" label={`${prefix}rest`.replace(/^./, (c) => c.toUpperCase())} value={`${avg(cur, 'rest')}`} delta={d(avg(cur, 'rest'), avg(prev, 'rest'))} onPress={() => router.push('/home/rest')} />
        <Score
          icon="zap"
          label={range === 'week' ? 'Streak' : 'Best streak'}
          value={`${range === 'week' ? health.streakDays : Math.max(health.streakDays, bestStreak(state.sessions))}`}
          unit="days"
          delta={d(health.streakDays, healthYesterday.streakDays)}
          onPress={() => router.push('/home/streak')}
        />
      </View>

      {/* HE #40: one key for what moves each score. All scores are 0–100 except Streak (days). */}
      <View style={st.legend} accessible accessibilityLabel="How your scores work. Focus: up when you finish focus blocks, down when you open blocked apps. Rest: up with sleep and screen breaks on your duck. Streak: days in a row you hit your focus goal. Duck health blends all three; 75 to 100 is healthy, 50 to 74 okay, under 50 needs care.">
        <Text style={[type.label, { marginBottom: 8 }]}>How your scores work</Text>
        <Legend icon="target" text="Focus (0–100): goes up when you finish focus blocks, down when you open blocked apps." />
        <Legend icon="moon" text="Rest (0–100): goes up with sleep and screen breaks on your duck." />
        <Legend icon="zap" text="Streak (days): days in a row you hit your focus goal." />
        <Legend icon="heart" text="Duck health (0–100) blends all three: 75+ healthy, 50–74 okay, under 50 needs care." />
      </View>
    </ScrollView>
  );
}

function Legend({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginBottom: 8 }}>
      <Badge icon={icon} size={24} />
      <Text style={[type.small, { flex: 1, color: colors.ink }]}>{text}</Text>
    </View>
  );
}

function Score({ icon, label, value, unit, delta, onPress }: { icon: IconName; label: string; value: string; unit?: string; delta: number; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [st.card, pressed && { backgroundColor: colors.cardPressed }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Badge icon={icon} size={26} />
        <Text style={[type.label, { fontSize: 13, flex: 1 }]} numberOfLines={1}>
          {label}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <Text style={type.stat}>
          {value}
          {unit ? <Text style={[type.small, { fontSize: 12 }]}> {unit}</Text> : null}
          <Text style={{ fontFamily: font.medium, fontSize: 11, color: delta >= 0 ? colors.green : colors.danger }}>{`  ${delta >= 0 ? '↑' : '↓'} ${Math.abs(delta)}`}</Text>
        </Text>
        <View style={st.arrow}>
          <Feather name="arrow-up-right" size={15} color={colors.ink} />
        </View>
      </View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  seg: { flexDirection: 'row', gap: 6, marginBottom: 14 },
  segBtn: { minWidth: 76, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  card: { width: '48.5%', height: 118, backgroundColor: colors.card, borderRadius: radius.md, padding: 14, justifyContent: 'space-between' },
  legend: { backgroundColor: colors.card, borderRadius: radius.md, padding: 14, marginTop: 14 },
  arrow: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
});
