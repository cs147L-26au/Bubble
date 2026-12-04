// Flow 7 · Duck's health: score, sick→healthy slider, what changed, and the scores behind it (HE #40).
// Every number comes from real data: focus sessions, plus sleep/breaks/blocked-app opens from the duck (Supabase).
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Duck from '../../components/Duck';
import { Badge, Button, Chevron, DetailHeader, Dialog, Group, IconName, RoundButton, Row, Screen } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { BREAK_GOAL, restOptions, scoreChanges } from '../../data/duckHealth';
import { formatDuration, formatMinute } from '../../data/format';
import { appName } from '../../data/sampleData';
import { colors, font, radius, type } from '../../theme';

export default function Health() {
  const router = useRouter();
  const { state, today, yesterday, nextBlock } = useBubble();
  const [showHealthHelp, setShowHealthHelp] = useState(false);
  const closeHealthHelp = () => setShowHealthHelp(false);
  const health = today;
  const diff = today.score - yesterday.score;
  const sick = health.mood === 'sick';
  const healthy = health.mood === 'healthy';
  const part = scoreChanges(today, yesterday);
  // HE #48: sleep only shows up here when the user chose to count it.
  const { sleep, sleepGoalMinutes } = restOptions(state.settings);
  const sleepHours = `${Math.round((sleepGoalMinutes / 60) * 10) / 10}`;
  const restLabel =
    today.sleepMinutes === null
      ? 'Rest (no duck data today)'
      : sleep
        ? today.sleepMinutes
          ? `Slept ${formatDuration(today.sleepMinutes)}`
          : 'Phone wasn\u2019t on the duck last night'
        : `Screen breaks: ${today.breaks ?? 0} of ${BREAK_GOAL}`;
  const lastOpen = [...(state.signals ?? [])].reverse().find((x) => x.type === 'blocked_app_open');
  const openedApp = appName(String(lastOpen?.value?.app ?? state.settings.blockedAppIds[0] ?? 'blocked apps'));

  const focusChange = { icon: 'target' as IconName, label: today.focusedMinutes ? `Focused ${formatDuration(today.focusedMinutes)}` : 'No focus session yet today', delta: part.focus };
  const distractionChange = { icon: 'grid' as IconName, label: today.blockedOpens ? `Opened ${openedApp} ${today.blockedOpens}× during focus` : 'No blocked apps opened today', delta: part.distraction };
  // Wizard of Oz: the phone reports opens, not app-usage duration. Never invent
  // the Figma's "2h on TikTok yesterday" / "3h on Instagram yesterday" values.
  const changes: { icon: IconName; label: string; delta: number }[] = [
    healthy ? focusChange : distractionChange,
    {
      icon: 'moon',
      label: restLabel,
      delta: part.rest,
    },
    { icon: 'zap', label: today.streakDays ? healthy ? `${today.streakDays}-day streak bonus` : `Streak: ${today.streakDays} days` : 'Streak reset', delta: part.streak },
    healthy ? distractionChange : focusChange,
  ];

  const pos = Math.max(0, Math.min(1, health.score / 100));
  return (
    <Screen footer={!healthy ? <Button label="Change blocked apps" wide onPress={() => router.push('/settings/blocked')} /> : undefined}>
      <DetailHeader
        title="Duck’s health"
        titleAccessory={<RoundButton icon="help-circle" label="How duck health works" size={32} onPress={() => setShowHealthHelp(true)} />}
      />
      <Dialog
        visible={showHealthHelp}
        icon="heart"
        title="How duck health works"
        cancel={false}
        confirm="Got it"
        onCancel={closeHealthHelp}
        onConfirm={closeHealthHelp}
      >
        <ScrollView style={st.helpScroll} contentContainerStyle={st.helpContent}>
          <Text style={type.body}>Your duck’s health reflects a balance of focus, rest, and your streak.</Text>
          <Text style={type.body}><Text style={type.label}>Focus. </Text>Spending more of each planned session focused helps your score. Recent sessions count more, so getting back on track helps.</Text>
          <Text style={type.body}><Text style={type.label}>Rest. </Text>{sleep ? `Daytime screen breaks on your duck help, and so does sleep with your phone on the duck, up to your ${sleepHours}-hour target. Docking for sleep after midnight can lower rest.` : 'Daytime screen breaks on your duck help. Sleep doesn\u2019t count unless you turn it on in Rest score.'} Focusing more than six hours in a day also lowers rest, even without dock data.</Text>
          <Text style={type.body}><Text style={type.label}>Streak. </Text>On consecutive days, focus for at least 60% of one planned session to build a streak bonus. A gap breaks the streak.</Text>
          <Text style={type.body}><Text style={type.label}>Distractions. </Text>Recorded blocked-app opens lower that day’s health score.</Text>
        </ScrollView>
      </Dialog>
      <View style={st.hero}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <View>
            <Text style={type.bigStat}>
              {health.score}
              <Text style={type.small}> /100</Text>
            </Text>
            <View style={{ alignSelf: 'flex-start', backgroundColor: colors.white, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 }}>
              <Text style={[type.caption, { color: colors.ink }]}>{health.mood.toUpperCase()}</Text>
            </View>
            <Text style={[type.small, { marginTop: 6, color: colors.ink }]}>{diff === 0 ? 'Same as yesterday' : `${diff > 0 ? 'Up' : 'Down'} ${Math.abs(diff)} since yesterday`}</Text>
          </View>
          <View style={{ marginRight: 25, marginTop: 12 }}><Duck look={health.mood} size={80} /></View>
        </View>
        {/* sick — okay — healthy slider */}
        <View style={{ marginTop: 16 }}>
          <View style={{ height: 10, borderRadius: radius.pill, backgroundColor: colors.butterDeep }} accessibilityLabel={`Health ${health.score} out of 100, ${health.mood}`}>
            <View style={{ width: `${pos * 100}%`, height: 10, borderRadius: radius.pill, backgroundColor: colors.ink }} />
            {[50, 75].map((point) => <View key={point} style={{ position: 'absolute', left: `${point}%`, height: 10, width: 2, backgroundColor: colors.white }} />)}
            <View style={{ position: 'absolute', left: `${pos * 100}%`, top: -5, width: 20, height: 20, marginLeft: -10, borderRadius: 10, backgroundColor: colors.white, borderWidth: 5, borderColor: colors.ink }} />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
            {['Sick', 'Okay', 'Healthy'].map((l) => (
              <Text key={l} style={[type.small, { fontSize: 12, color: colors.ink, fontFamily: health.mood === l.toLowerCase() ? font.semibold : font.regular }]}>
                {l}
              </Text>
            ))}
          </View>
        </View>
      </View>

      <Text style={st.heading}>{healthy ? 'What changed today' : 'What changed'}</Text>
      <Group style={{ borderRadius: radius.lg }}>
        {changes.map((c) => (
          <Row key={c.label} left={<Badge icon={c.icon} size={32} />} label={c.label} right={<Text style={[type.label, { fontFamily: font.semibold, color: !healthy && !sick && c.delta > 0 ? colors.green : colors.ink }]}>{c.delta > 0 ? `+${c.delta}` : c.delta < 0 ? `−${Math.abs(c.delta)}` : '±0'}</Text>} />
        ))}
      </Group>

      {!healthy ? (
        <>
          <Text style={st.heading}>{sick ? 'How to get your duck back' : `How to get ${state.duck.name} to Healthy`}</Text>
          <Group style={{ backgroundColor: colors.butter, borderRadius: radius.lg }}>
            {sick ? <Row left={<Badge letter="1" size={32} bg={colors.white} />} label="Okay · 50" sub={`Stay off blocked apps in your ${nextBlock ? formatMinute(nextBlock.startMinute).replace(':00', '') : 'next'} focus block`} /> : null}
            <Row left={<Badge letter={sick ? '2' : '1'} size={32} bg={colors.white} />} label="Healthy · 75" sub={sick ? (sleep ? "2 hours of focus and a good night's sleep" : '2 hours of focus and a few screen breaks') : `Keep your ${nextBlock ? `${formatMinute(nextBlock.startMinute).replace(':00', '')}–${formatMinute(nextBlock.endMinute).replace(':00', '')}` : 'next'} blocked hours and ${sleep ? `get ${sleepHours}+ hours of sleep` : `take ${BREAK_GOAL} screen breaks`}`} />
          </Group>
        </>
      ) : (
        <>
          <Text style={st.heading}>Scores that make up health</Text>
          <Group style={{ borderRadius: radius.lg }}>
            <Row left={<Badge icon="target" size={32} />} label="Focus" right={<Score v={`${health.focus}`} />} onPress={() => router.push('/home/focus')} />
            <Row left={<Badge icon="moon" size={32} />} label="Rest" right={<Score v={`${health.rest}`} />} onPress={() => router.push('/home/rest')} />
            <Row left={<Badge icon="zap" size={32} />} label="Streak" right={<Score v={`${health.streakDays} ${health.streakDays === 1 ? 'day' : 'days'}`} />} onPress={() => router.push('/home/streak')} />
          </Group>
        </>
      )}
    </Screen>
  );
}

const Score = ({ v }: { v: string }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
    <Text style={[type.label, { fontFamily: font.semibold }]}>{v}</Text>
    <Chevron />
  </View>
);

const st = StyleSheet.create({
  helpScroll: { alignSelf: 'stretch', flexGrow: 0, flexShrink: 1, marginTop: 12 },
  helpContent: { gap: 8 },
  hero: { backgroundColor: colors.butter, borderRadius: radius.lg, padding: 20, marginBottom: 16, overflow: 'hidden' },
  heading: { ...type.h2, fontSize: 17, marginBottom: 10, marginLeft: 4 },
});
