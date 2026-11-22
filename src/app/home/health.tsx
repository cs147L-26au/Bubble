// Flow 7 · Duck's health: score, sick→healthy slider, what changed, and the scores behind it (HE #40).
// Every number comes from real data: focus sessions, plus sleep/breaks/blocked-app opens from the duck (Supabase).
import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import Duck from '../../components/Duck';
import { Badge, Bubbles, Chevron, DetailHeader, Group, IconName, Row, Screen } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { scoreChanges } from '../../data/duckHealth';
import { formatDuration } from '../../data/format';
import { appName } from '../../data/sampleData';
import { colors, font, radius, type } from '../../theme';

export default function Health() {
  const router = useRouter();
  const { state, today, yesterday } = useBubble();
  const health = today;
  const diff = today.score - yesterday.score;
  const sick = health.mood === 'sick';
  const part = scoreChanges(today, yesterday);
  const lastOpen = [...(state.signals ?? [])].reverse().find((x) => x.type === 'blocked_app_open');
  const openedApp = appName(String(lastOpen?.value?.app ?? state.settings.blockedAppIds[0] ?? 'blocked apps'));

  const changes: { icon: IconName; label: string; delta: number }[] = [
    { icon: 'target', label: today.focusedMinutes ? `Focused ${formatDuration(today.focusedMinutes)} today` : 'No focus session yet today', delta: part.focus },
    {
      icon: 'moon',
      label: today.sleepMinutes === null ? 'Rest (no duck data last night)' : today.sleepMinutes ? `Slept ${formatDuration(today.sleepMinutes)}` : 'Phone wasn\u2019t on the duck last night',
      delta: part.rest,
    },
    { icon: 'zap', label: today.streakDays ? `${today.streakDays}-day streak bonus` : 'Streak reset', delta: part.streak },
    ...(today.blockedOpens || part.distraction
      ? [{ icon: 'grid' as IconName, label: today.blockedOpens ? `Opened ${openedApp} ${today.blockedOpens}\u00d7 today` : 'No blocked apps opened today', delta: part.distraction }]
      : []),
  ];

  const pos = Math.max(0, Math.min(1, health.score / 100));
  return (
    <Screen>
      <DetailHeader title="Duck's health" />
      <View style={{ backgroundColor: sick ? colors.card : colors.butter, borderRadius: radius.lg, padding: 18, marginBottom: 18, overflow: 'hidden' }}>
        <Bubbles />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <View>
            <Text style={type.bigStat}>
              {health.score}
              <Text style={type.small}> /100</Text>
            </Text>
            <View style={{ alignSelf: 'flex-start', backgroundColor: colors.white, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 }}>
              <Text style={[type.caption, { color: colors.ink }]}>{health.mood.toUpperCase()}</Text>
            </View>
            <Text style={[type.small, { marginTop: 6 }]}>{diff === 0 ? 'Same as yesterday' : `${diff > 0 ? 'Up' : 'Down'} ${Math.abs(diff)} since yesterday`}</Text>
          </View>
          <Duck look={health.mood} size={90} />
        </View>
        {/* sick — okay — healthy slider */}
        <View style={{ marginTop: 16 }}>
          <View style={{ height: 4, borderRadius: 2, backgroundColor: colors.white }}>
            <View style={{ width: `${pos * 100}%`, height: 4, borderRadius: 2, backgroundColor: colors.ink }} />
            <View style={{ position: 'absolute', left: `${pos * 100}%`, top: -6, width: 16, height: 16, marginLeft: -8, borderRadius: 8, backgroundColor: colors.white, borderWidth: 3, borderColor: colors.ink }} />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
            {['Sick', 'Okay', 'Healthy'].map((l) => (
              <Text key={l} style={[type.small, { fontSize: 11 }]}>
                {l}
              </Text>
            ))}
          </View>
        </View>
      </View>

      <Text style={[type.h2, { marginBottom: 10 }]}>{sick ? 'What changed' : 'What changed today'}</Text>
      <Group>
        {changes.map((c) => (
          <Row key={c.label} left={<Badge icon={c.icon} size={26} />} label={c.label} right={<Text style={{ fontFamily: font.semibold, color: colors.ink }}>{c.delta > 0 ? `+${c.delta}` : c.delta < 0 ? `−${Math.abs(c.delta)}` : '±0'}</Text>} />
        ))}
      </Group>

      {sick ? (
        <>
          <Text style={[type.h2, { marginBottom: 10, marginTop: 6 }]}>How to get your duck back</Text>
          <View style={{ backgroundColor: colors.butter, borderRadius: radius.md, overflow: 'hidden' }}>
            <Row left={<Badge letter="1" size={26} bg={colors.white} />} label="Okay · 50" sub="Stay off blocked apps in your next focus block" />
            <Row left={<Badge letter="2" size={26} bg={colors.white} />} label="Healthy · 75" sub="2 hours of focus and a good night's sleep" />
          </View>
        </>
      ) : (
        <>
          <Text style={[type.h2, { marginBottom: 10, marginTop: 6 }]}>Scores that make up health</Text>
          <Group>
            <Row left={<Badge icon="target" size={26} />} label="Focus" right={<Score v={`${health.focus}`} />} onPress={() => router.push('/home/focus')} />
            <Row left={<Badge icon="moon" size={26} />} label="Rest" right={<Score v={`${health.rest}`} />} onPress={() => router.push('/home/rest')} />
            <Row left={<Badge icon="zap" size={26} />} label="Streak" right={<Score v={`${health.streakDays} days`} />} onPress={() => router.push('/home/streak')} />
          </Group>
        </>
      )}
    </Screen>
  );
}

const Score = ({ v }: { v: string }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
    <Text style={{ fontFamily: font.semibold, color: colors.ink }}>{v}</Text>
    <Chevron />
  </View>
);
