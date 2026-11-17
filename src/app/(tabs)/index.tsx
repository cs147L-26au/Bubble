// Home, built from the team's new design (cs 147 chat, Nov 16).
// Adds three HE fixes: a separate duck-connection badge (HE #55), a Start / Pause
// focus control (HE #33, #57) and numbers that come from one source (HE #40).

import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Duck from '../../components/Duck';
import { TAB_BAR_SPACE } from '../../components/TabBar';
import { IconButton } from '../../components/ui';
import { focusedMinutesToday, useBubble } from '../../data/BubbleStore';
import { formatDuration, formatMinute, greeting, MOOD_WORD } from '../../data/format';
import { colors, radius, type } from '../../theme';

export default function Home() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state, health, activeBlock } = useBubble();

  const name = state.user?.name?.split(' ')[0] ?? 'there';
  const minutesToday = focusedMinutesToday(state.sessions);
  const quote = minutesToday > 0 ? `“Quack! ${formatDuration(minutesToday)} of focus today.”` : '“Quack! Ready when you are.”';
  const paired = state.duck.connection === 'paired';

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE + insets.bottom }}>
      {/* Hero */}
      <View style={[st.hero, { paddingTop: insets.top + 12 }]}>
        <View style={st.heroTop}>
          <View style={[st.badge, { backgroundColor: paired ? colors.sage : colors.surface }]}>
            <Feather name={paired ? 'link' : 'bluetooth'} size={12} color={colors.ink} />
            <Text style={st.badgeText}>{paired ? 'Duck connected' : 'Duck not paired'}</Text>
          </View>
          <IconButton icon="bell" label="Notifications" />
        </View>

        <View style={st.heroBody}>
          <View style={{ flex: 1 }}>
            <Text style={[type.body, { fontSize: 14 }]}>
              {greeting()}, {name}
            </Text>
            <Text style={[type.hero, { marginTop: 6 }]} accessibilityRole="header">
              Your duck is feeling <Text style={type.heroBold}>{MOOD_WORD[health.mood]}</Text> today
            </Text>
          </View>
          <Duck look={health.mood} size={110} />
        </View>

        <Pressable style={st.quote} onPress={() => router.push('/(tabs)/progress')} accessibilityRole="button" accessibilityLabel="See why your duck feels this way">
          <Text style={[type.label, { flex: 1 }]}>{quote}</Text>
          <Text style={[type.label, { fontWeight: '700', marginRight: 10 }]}>See why</Text>
          <View style={st.arrow}>
            <Feather name="arrow-up-right" size={16} color={colors.ink} />
          </View>
        </Pressable>
      </View>

      <View style={st.section}>
        <FocusCard blockEnd={activeBlock ? formatMinute(activeBlock.endMinute) : undefined} />

        <View style={st.todayHead}>
          <Text style={type.h2}>Today</Text>
          <Feather name="more-horizontal" size={20} color={colors.ink} />
        </View>

        <View style={st.grid}>
          <StatCard label="Duck health" value={health.score} unit="/100" bg={colors.butter} onPress={() => router.push('/(tabs)/progress')} />
          <StatCard label="Focus" value={health.focus} unit="/100" bg={colors.sage} onPress={() => router.push('/(tabs)/progress')} />
          <StatCard label="Rest" value={health.rest} unit="/100" bg={colors.lavender} onPress={() => router.push('/(tabs)/progress')} />
          <StatCard label="Streak" value={health.streakDays} unit={health.streakDays === 1 ? 'day' : 'days'} bg={colors.peach} onPress={() => router.push('/(tabs)/progress')} />
        </View>
      </View>
    </ScrollView>
  );
}

/* ---------- Focus session control ---------- */

function FocusCard({ blockEnd }: { blockEnd?: string }) {
  const { state, actions } = useBubble();
  const s = state.activeSession;
  const paused = s?.pausedUntil && new Date(s.pausedUntil) > new Date();

  let title: string;
  let sub: string;
  let buttons: React.ReactNode;

  if (s) {
    const elapsed = Math.round((Date.now() - new Date(s.start).getTime()) / 60_000);
    title = paused ? 'Focus paused' : 'Focusing now';
    sub = paused
      ? `Blocked apps are open until ${new Date(s.pausedUntil!).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
      : `${formatDuration(elapsed)} of ${formatDuration(s.plannedMinutes)} · blocked apps are off-limits`;
    buttons = (
      <>
        {paused ? (
          <SmallButton label="Resume" onPress={actions.resumeSession} />
        ) : (
          <SmallButton label="Pause 15 min" onPress={() => actions.pauseSession(15)} />
        )}
        <SmallButton label="End" dark onPress={actions.endSession} />
      </>
    );
  } else if (blockEnd) {
    title = 'Focus hours are on';
    sub = `Blocking until ${blockEnd}`;
    buttons = <SmallButton label="Start a session" dark onPress={() => actions.startSession(50)} />;
  } else {
    title = 'Ready to focus?';
    sub = 'Start a 50-minute session any time.';
    buttons = <SmallButton label="Start focus" dark onPress={() => actions.startSession(50)} />;
  }

  return (
    <View style={st.focus}>
      <View style={{ flex: 1 }}>
        <Text style={type.label}>{title}</Text>
        <Text style={[type.caption, { marginTop: 2 }]}>{sub}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>{buttons}</View>
    </View>
  );
}

function SmallButton({ label, onPress, dark }: { label: string; onPress: () => void; dark?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[st.small, dark && { backgroundColor: colors.ink }]}>
      <Text style={{ color: dark ? colors.white : colors.ink, fontWeight: '600', fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

/* ---------- Stat card ---------- */

function StatCard({ label, value, unit, bg, onPress }: { label: string; value: number; unit: string; bg: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}: ${value} ${unit}`} style={[st.card, { backgroundColor: bg }]}>
      <Text style={type.label}>{label}</Text>
      <View style={st.cardBottom}>
        <Text style={type.stat}>
          {value}
          <Text style={[type.caption, { color: colors.inkSoft }]}> {unit}</Text>
        </Text>
        <View style={st.cardArrow}>
          <Feather name="arrow-up-right" size={16} color={colors.ink} />
        </View>
      </View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  hero: {
    backgroundColor: colors.hero,
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill },
  badgeText: { fontSize: 12, fontWeight: '600', color: colors.ink },
  heroBody: { flexDirection: 'row', alignItems: 'center', marginTop: 20, marginBottom: 18 },
  quote: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingLeft: 18,
    paddingRight: 6,
    paddingVertical: 6,
  },
  arrow: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  section: { paddingHorizontal: 20, paddingTop: 20 },
  focus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: 14,
    marginBottom: 20,
  },
  small: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.pill, backgroundColor: colors.bg },
  todayHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  card: { width: '48.5%', height: 150, borderRadius: radius.lg, padding: 16, justifyContent: 'space-between' },
  cardBottom: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  cardArrow: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.07)', alignItems: 'center', justifyContent: 'center' },
});
