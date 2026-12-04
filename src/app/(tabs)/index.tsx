// Flow 6 · Home, matched to the Figma: status line, greeting, duck health card,
// four score cards. Healthy / okay / sick versions change the duck, the line it says,
// and (when sick) show a "Help your duck" card.
// Extra from our HE (not in the Figma): Start / Pause / End focus (HE #33, #57).

import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Duck from '../../components/Duck';
import { TAB_BAR_SPACE } from '../../components/TabBar';
import { Badge, Button, IconName, RoundButton } from '../../components/ui';
import { dailyFocus, focusedMinutesToday, useBubble } from '../../data/BubbleStore';
import { dayKey, topComputerUses } from '../../data/duckHealth';
import { formatDuration, formatMinute, greeting } from '../../data/format';
import { fallbackQuote, getDailyQuote, Quote } from '../../data/quotes';
import { appName } from '../../data/sampleData';
import { colors, font, radius, type } from '../../theme';

export default function Home() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state, health, activeBlock, nextBlock } = useBubble();

  const name = state.user?.name ?? 'there';
  const today = focusedMinutesToday(state.sessions);
  const week = dailyFocus(state.sessions, 14);
  const thisWeek = week.slice(7).reduce((a, b) => a + b, 0);
  const lastWeek = week.slice(0, 7).reduce((a, b) => a + b, 0);
  const change = lastWeek ? Math.round(((thisWeek - lastWeek) / lastWeek) * 100) : 0;
  const maxDay = Math.max(1, ...week.slice(7));

  const status = activeBlock
    ? `Focus block on until ${formatMinute(activeBlock.endMinute)}`
    : nextBlock
      ? `Next focus block at ${formatMinute(nextBlock.startMinute)}`
      : 'No more focus blocks today';

  const seenMin = state.device?.lastSeenAt ? (Date.now() - new Date(state.device.lastSeenAt).getTime()) / 60000 : Infinity;
  const duckLink = !state.device
    ? { on: false, label: 'No duck linked' }
    : seenMin < 10
      ? { on: true, label: 'Duck connected' }
      : { on: false, label: 'Duck offline' };

  const firstBlocked = state.settings.blockedAppIds[0];
  const say =
    health.mood === 'healthy'
      ? today > 0
        ? `Quack! ${formatDuration(today)} of focus today.`
        : 'Quack! Ready when you are.'
      : health.mood === 'okay'
        ? '20 more minutes of focus would perk me up!'
        : // HE #60: when the duck is low, it says how to get better, not just that it's sad.
          firstBlocked
          ? `A bit too much ${appName(firstBlocked)}. One focus block and I’ll bounce back!`
          : 'I’m a bit low. One short focus block and I’ll bounce back!';

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingHorizontal: 22, paddingTop: insets.top, paddingBottom: TAB_BAR_SPACE }} showsVerticalScrollIndicator={false}>
      {/* status + greeting */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6, flexWrap: 'wrap' }}>
        <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: activeBlock ? colors.indigo : colors.inkMuted }} />
        <Text style={[type.small, { fontSize: 13 }]}>{status}</Text>
        <Text style={[type.small, { fontSize: 13 }]}>·</Text>
        {/* HE #55: whether the physical duck is talking to Bubble, always visible on Home. */}
        <Pressable onPress={() => router.push('/settings/duck' as never)} accessibilityRole="button" accessibilityLabel={`${duckLink.label}. Open duck settings`} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: duckLink.on ? colors.green : colors.inkMuted }} />
          <Text style={[type.small, { fontSize: 13, color: colors.ink }]}>{duckLink.label}</Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
        <View style={{ flex: 1, marginBottom: 12 }} accessible accessibilityRole="header" accessibilityLabel={`${greeting()}, ${name}`}>
          <Text style={st.greeting}>{greeting().replace(' ', '\n')},</Text>
          <View style={{ alignSelf: 'flex-start' }}>
            <View style={st.nameMarker} />
            <Text style={st.greeting}>{name}</Text>
          </View>
        </View>
        <View style={{ marginTop: 12 }}><RoundButton icon="bell" label="Notifications" size={44} onPress={() => router.push('/home/notifications')} /></View>
      </View>

      {/* duck health */}
      <Pressable onPress={() => router.push('/home/health')} accessibilityRole="button" accessibilityLabel={`Duck health ${health.score} out of 100, ${health.mood}. See why`} style={[st.hero, health.mood === 'sick' && { height: 214 }]}>
        <View style={{ flex: 1, justifyContent: 'space-between' }}>
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Feather name="heart" size={14} color={colors.ink} />
              <Text style={[type.label, { fontSize: 13 }]}>Duck health</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: 6 }}>
              <Text style={type.bigStat}>{health.score}</Text>
              <Text style={[type.small, { marginBottom: 12, marginLeft: 4 }]}>/100</Text>
            </View>
            <View style={st.moodTag}>
              <Text style={[type.caption, { color: colors.ink, letterSpacing: 1.2 }]}>{health.mood.toUpperCase()}</Text>
            </View>
          </View>
          <View style={st.seeWhy}>
            <Text style={[type.label, { fontSize: 14, fontFamily: font.semibold }]}>See why</Text>
            <Feather name="arrow-up-right" size={14} color={colors.ink} />
          </View>
        </View>
        <View style={[st.speech, { maxWidth: health.mood === 'healthy' ? 160 : 202 }]}>
            <Text style={[type.small, { color: colors.ink }]}>{say}</Text>
        </View>
        <View style={{ position: 'absolute', right: 45, bottom: 38 }}>
          <Duck look={health.mood} size={100} />
        </View>
      </Pressable>

      {health.mood === 'sick' ? (
        <View style={st.help}>
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
            <Badge icon="crosshair" size={32} bg={colors.white} />
            <Text style={[type.small, { flex: 1, color: colors.ink }]}>
              <Text style={{ fontFamily: font.semibold }}>Your duck can recover. </Text>
              Stay off blocked apps in your {nextBlock ? formatMinute(nextBlock.startMinute).replace(':00', '') : 'next'} focus block to get it back to Okay. Every focus minute counts, and nothing you did is permanent.
            </Text>
          </View>
          <Button label="Change blocked apps" wide onPress={() => router.push('/settings/blocked')} />
        </View>
      ) : null}

      {/* scores */}
      <View style={st.grid}>
        <StatCard compact={health.mood === 'sick'} icon="target" label="Focus" value={`${health.focus}`} unit="/100" onPress={() => router.push('/home/focus')} />
        <StatCard compact={health.mood === 'sick'} icon="moon" label="Rest" value={`${health.rest}`} unit="/100" onPress={() => router.push('/home/rest')} />
        <StatCard icon="zap" label="Streak" value={`${health.streakDays}`} unit={health.streakDays === 1 ? 'day' : 'days'} onPress={() => router.push('/home/streak')} />
        {/* HE #58: Home is today; this card is the one door to trends on Progress (no repeated charts here). */}
        <StatCard icon="bar-chart-2" label="Your progress" onPress={() => router.push('/(tabs)/progress')}>
          <Text style={[type.stat, { fontSize: 24, lineHeight: 28 }]}>{`${change >= 0 ? '+' : ''}${change}%`}</Text>
          <Text style={[type.small, { fontSize: 11, lineHeight: 14, marginBottom: 2 }]}>{change >= 0 ? 'more focus' : 'less focus'}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 22 }}>
            {week.slice(7).map((m, i) => (
              <View key={i} style={{ width: 6, height: Math.max(5, (m / maxDay) * 22), borderRadius: 3, backgroundColor: m ? colors.indigo : 'transparent', borderWidth: m ? 0 : 1, borderColor: colors.inkMuted }} />
            ))}
          </View>
        </StatCard>
      </View>

      <View style={{ marginTop: 12 }}><FocusControl /></View>
      <SessionSummary />
      <ComputerCard />
      <DailyLine />
    </ScrollView>
  );
}

/** Right after a focus session ends (from Home, a focus block, or the duck's button): what it added up to. */
function SessionSummary() {
  const { state } = useBubble();
  const [hidden, setHidden] = useState<string | null>(null);
  const last = state.sessions[state.sessions.length - 1];
  if (!last || state.activeSession || hidden === last.id) return null;
  const end = new Date(last.end).getTime();
  if (Date.now() - end > 20 * 60_000) return null;
  const start = new Date(last.start).getTime();
  const during = (state.signals ?? []).filter((x) => {
    const t = new Date(x.at).getTime();
    return x.type === 'blocked_app_open' && t >= start && t <= end + 5_000;
  });
  const phone = during.filter((x) => x.value?.device !== 'mac');
  const mac = during.filter((x) => x.value?.device === 'mac');
  const events = (state.duck.coinEvents ?? []).filter((e) => {
    const t = new Date(e.at).getTime();
    return t >= start && t <= end + 5_000;
  });
  const earned = events.filter((e) => e.amount > 0).reduce((n, e) => n + e.amount, 0);
  const spent = -events.filter((e) => e.amount < 0).reduce((n, e) => n + e.amount, 0);
  const names = (list: typeof during) => [...new Set(list.map((x) => appName(String(x.value?.app ?? ''))))].filter(Boolean).slice(0, 2).join(', ');
  const lines = [
    `${formatDuration(last.focusedMinutes)} focused`,
    phone.length ? `${names(phone)} blocked ${phone.length}× on your phone` : 'No blocked apps opened on your phone',
    ...(mac.length ? [`${names(mac)} closed ${mac.length}× on your Mac`] : []),
    `${earned > 0 ? `+${earned}` : '0'} coins earned${spent ? ` · ${spent} spent opening apps anyway` : ''}`,
  ];
  return (
    <View style={st.summary} accessible accessibilityLiveRegion="polite" accessibilityLabel={`Session done. ${lines.join('. ')}`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <Badge icon="award" size={28} bg={colors.white} />
        <Text style={[type.label, { fontFamily: font.semibold, flex: 1 }]}>Session done!</Text>
        <Pressable onPress={() => setHidden(last.id)} accessibilityRole="button" accessibilityLabel="Hide session summary" hitSlop={10}>
          <Feather name="x" size={16} color={colors.ink} />
        </Pressable>
      </View>
      {lines.map((l) => (
        <View key={l} style={{ flexDirection: 'row', gap: 8, marginTop: 3 }}>
          <Text style={[type.small, { color: colors.ink }]}>•</Text>
          <Text style={[type.small, { color: colors.ink, flex: 1 }]}>{l}</Text>
        </View>
      ))}
    </View>
  );
}

/** "Today on your computer": productive vs. distracting minutes from the Mac tracker. Hidden until it sends data. */
function ComputerCard() {
  const { state, today: health } = useBubble();
  const productive = health.productiveMinutes;
  const distracting = health.distractingMinutes ?? 0;
  if (productive === null) return null;
  const idle = health.idleMinutes ?? 0;
  const active = productive + distracting;
  const share = active ? productive / active : 0;
  const top = topComputerUses(state.computerUsage ?? [], dayKey(new Date()));
  return (
    <View
      style={st.computer}
      accessible
      accessibilityLabel={`Today on your computer: ${formatDuration(productive)} productive, ${formatDuration(distracting)} distracting, ${formatDuration(idle)} idle`}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <Badge icon="monitor" size={28} />
        <Text style={[type.label, { fontFamily: font.semibold, flex: 1 }]}>Today on your computer</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 16, marginBottom: 10 }}>
        <View>
          <Text style={[type.stat, { fontSize: 22, lineHeight: 26 }]}>{formatDuration(productive)}</Text>
          <Text style={[type.small, { fontSize: 12 }]}>productive</Text>
        </View>
        <View>
          <Text style={[type.stat, { fontSize: 22, lineHeight: 26 }]}>{formatDuration(distracting)}</Text>
          <Text style={[type.small, { fontSize: 12 }]}>distracting</Text>
        </View>
        <View>
          <Text style={[type.stat, { fontSize: 22, lineHeight: 26 }]}>{formatDuration(idle)}</Text>
          <Text style={[type.small, { fontSize: 12 }]}>idle</Text>
        </View>
      </View>
      <View style={st.bar}>
        <View style={{ flex: Math.max(0.001, share), backgroundColor: colors.indigo }} />
        <View style={{ flex: Math.max(0.001, 1 - share), backgroundColor: colors.inkMuted, opacity: active ? 0.35 : 0 }} />
      </View>
      {top.length ? (
        <Text style={[type.small, { fontSize: 12, marginTop: 8 }]} numberOfLines={2}>
          Most time: {top.map((t) => `${t.name} ${formatDuration(t.minutes)}`).join(' · ')}
        </Text>
      ) : null}
    </View>
  );
}

/** "Today's nudge" from the ZenQuotes API, with loading and offline states. */
function DailyLine() {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [failed, setFailed] = useState(false);
  const load = () => {
    setFailed(false);
    setQuote(null);
    getDailyQuote()
      .then(setQuote)
      .catch(() => {
        setFailed(true);
        setQuote(fallbackQuote());
      });
  };
  useEffect(load, []);
  return (
    <View style={st.quote} accessibilityLiveRegion="polite">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <Badge icon="message-circle" size={26} bg={colors.white} />
        <Text style={[type.label, { fontFamily: font.semibold, flex: 1 }]}>Today's nudge</Text>
        {failed ? (
          <Pressable onPress={load} accessibilityRole="button" accessibilityLabel="Try loading today's nudge again" hitSlop={8}>
            <Feather name="refresh-cw" size={15} color={colors.ink} />
          </Pressable>
        ) : null}
      </View>
      {quote ? (
        <>
          <Text style={[type.body, { color: colors.ink }]}>“{quote.text}”</Text>
          <Text style={[type.small, { fontSize: 12, marginTop: 4 }]}>
            {quote.fromApi ? `— ${quote.author}` : failed ? 'Offline — showing one of your duck’s own lines' : `— ${quote.author}`}
          </Text>
        </>
      ) : (
        <ActivityIndicator color={colors.ink} style={{ alignSelf: 'flex-start' }} />
      )}
    </View>
  );
}

function StatCard({ icon, label, value, unit, onPress, children, compact }: { icon: IconName; label: string; value?: string; unit?: string; onPress: () => void; children?: React.ReactNode; compact?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={value ? `${label}: ${value} ${unit}` : label} style={({ pressed }) => [st.card, compact && { height: 104 }, pressed && { backgroundColor: colors.cardPressed }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Badge icon={icon} size={28} />
        <Text style={[type.label, { fontFamily: font.semibold }]}>{label}</Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View>
          {children ?? (
            <Text style={type.stat}>
              {value}
              <Text style={[type.small, { fontSize: 12 }]}> {unit}</Text>
            </Text>
          )}
        </View>
        <View style={st.arrow}>
          <Feather name="arrow-up-right" size={15} color={colors.ink} />
        </View>
      </View>
    </Pressable>
  );
}

/** Start / pause / end a focus session any time (HE #33, #57). */
function FocusControl() {
  const { state, actions } = useBubble();
  const [earned, setEarned] = useState<number | null>(null);
  const s = state.activeSession;
  if (!s) {
    return (
      <View style={st.focusRow}>
        <Badge icon={earned !== null ? 'award' : 'play'} size={28} />
        <Text style={[type.label, { flex: 1, fontSize: 14 }]} accessibilityLiveRegion="polite">
          {earned !== null ? (earned > 0 ? `Nice! +${earned} coins for your duck` : 'Session saved. 10+ minutes earns coins.') : 'Start a focus session'}
        </Text>
        <Button
          label="Start"
          small
          onPress={() => {
            setEarned(null);
            actions.startSession(50);
          }}
        />
      </View>
    );
  }
  const paused = !!s.pausedUntil && new Date(s.pausedUntil) > new Date();
  const elapsed = Math.round((Date.now() - new Date(s.start).getTime()) / 60_000);
  return (
    <View style={st.focusRow}>
      <Badge icon={paused ? 'pause' : 'target'} size={28} />
      <View style={{ flex: 1 }}>
        <Text style={[type.label, { fontSize: 14 }]}>{paused ? 'Focus paused' : s.blockId ? 'Focus block on' : 'Focusing'}</Text>
        <Text style={[type.small, { fontSize: 12 }]}>
          {formatDuration(elapsed)} of {formatDuration(s.plannedMinutes)}
          {paused ? '' : ' · distracting apps blocked'}
        </Text>
      </View>
      <Button label={paused ? 'Resume' : 'Pause 15m'} kind="white" small onPress={paused ? actions.resumeSession : () => actions.pauseSession(15)} />
      <Button label="End" small onPress={() => setEarned(actions.endSession())} />
    </View>
  );
}

const st = StyleSheet.create({
  greeting: { ...type.title, lineHeight: 31 },
  nameMarker: { position: 'absolute', left: 0, right: 0, height: 8, bottom: 1, backgroundColor: colors.marker },
  hero: { flexDirection: 'row', backgroundColor: colors.butter, borderRadius: radius.lg, padding: 20, height: 236, marginBottom: 14, overflow: 'hidden' },
  moodTag: { alignSelf: 'flex-start', backgroundColor: colors.white, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, marginTop: 4 },
  seeWhy: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.white, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 9 },
  speech: { position: 'absolute', top: 16, right: 16, backgroundColor: colors.white, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 10 },
  help: { backgroundColor: colors.butter, borderRadius: radius.lg, padding: 16, marginBottom: 12 },
  summary: { backgroundColor: colors.butter, borderRadius: radius.md, padding: 14, marginBottom: 12 },
  computer: { backgroundColor: colors.card, borderRadius: radius.md, padding: 14 },
  bar: { flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: colors.white },
  quote: { backgroundColor: colors.lavender, borderRadius: radius.md, padding: 14, marginTop: 12 },
  focusRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: radius.md, padding: 12, marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  card: { width: '48.5%', height: 128, backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, justifyContent: 'space-between' },
  arrow: { width: 44, height: 44, borderRadius: radius.pill, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
});
