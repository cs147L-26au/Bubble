// Flow 7 · Duck's health: score, sick→healthy slider, what changed, and the scores behind it (HE #40).
// "Slept" and app-open counts are Wizard of Oz (a prototype can't read sleep or screen time).
import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import Duck from '../../components/Duck';
import { Badge, Bubbles, Chevron, DetailHeader, Group, IconName, Row, Screen } from '../../components/ui';
import { focusedMinutesToday, useBubble } from '../../data/BubbleStore';
import { formatDuration } from '../../data/format';
import { appName } from '../../data/sampleData';
import { colors, font, radius, type } from '../../theme';

export default function Health() {
  const router = useRouter();
  const { state, health, healthYesterday } = useBubble();
  const diff = health.score - healthYesterday.score;
  const today = focusedMinutesToday(state.sessions);
  const blocked = appName(state.settings.blockedAppIds[0] ?? 'instagram');
  const sick = health.mood === 'sick';

  const changes: { icon: IconName; label: string; delta: number }[] = sick
    ? [
        { icon: 'grid', label: `3h on ${blocked} yesterday`, delta: -18 },
        { icon: 'moon', label: 'Slept 5h', delta: -9 },
        { icon: 'zap', label: 'Streak reset', delta: -6 },
        { icon: 'target', label: `Focused ${formatDuration(Math.max(today, 40))} this morning`, delta: +8 },
      ]
    : [
        { icon: 'target', label: `Focused ${formatDuration(Math.max(today, 130))}`, delta: +12 },
        { icon: 'moon', label: 'Slept 7h 30m', delta: +6 },
        { icon: 'zap', label: `${health.streakDays}-day streak bonus`, delta: +Math.min(10, health.streakDays) },
        { icon: 'grid', label: `Opened ${blocked} 3× during focus`, delta: -4 },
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
          <Row key={c.label} left={<Badge icon={c.icon} size={26} />} label={c.label} right={<Text style={{ fontFamily: font.semibold, color: colors.ink }}>{c.delta > 0 ? `+${c.delta}` : `−${Math.abs(c.delta)}`}</Text>} />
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
