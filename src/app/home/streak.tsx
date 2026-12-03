// Flow 7 · Streak detail. Real data: days that hit the focus goal.
import { Text, View } from 'react-native';
import Duck from '../../components/Duck';
import { B, ScoreHero, WeekDots } from '../../components/Score';
import { DetailHeader, Group, Row, Screen } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { bestStreak, goalDaysLast, goalDaysThisMonth } from '../../data/duckHealth';
import { colors, radius, type } from '../../theme';

export default function Streak() {
  const { state, health } = useBubble();
  const n = health.streakDays;
  const best = Math.max(n, bestStreak(state.sessions));
  const month = goalDaysThisMonth(state.sessions);
  const toGo = 7 - (n % 7);
  return (
    <Screen>
      <DetailHeader title="Streak" />
      <ScoreHero icon="zap" value={`${n} ${n === 1 ? 'day' : 'days'}`} tag={n >= 3 ? 'HEALING FASTER' : 'BUILDING'} text="Days in a row you hit your focus goal. Longer streaks help your duck heal faster." />
      <Text style={[type.h2, { marginBottom: 10 }]}>Last 7 days</Text>
      <View style={{ backgroundColor: colors.card, borderRadius: radius.md, padding: 4, marginBottom: 14 }}>
        <WeekDots days={goalDaysLast(state.sessions, 7)} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.lavender, borderRadius: radius.md, padding: 14, marginBottom: 18 }}>
        <Duck size={44} still />
        <View style={{ flex: 1 }}>
          <Text style={[type.label, { fontSize: 14 }]}>{toGo === 1 ? '1 more day' : `${toGo} more days`} to a {n + toGo}-day streak</Text>
          <Text style={[type.small, { fontSize: 12 }]}>Each day you hit your goal adds to your duck’s streak bonus.</Text>
        </View>
      </View>
      <Text style={[type.h2, { marginBottom: 10 }]}>Your record</Text>
      <Group>
        <Row label="Best streak" right={<B>{`${best} ${best === 1 ? 'day' : 'days'}`}</B>} />
        <Row label="Goal hit this month" right={<B>{`${month.hit} of ${month.of} days`}</B>} />
      </Group>
    </Screen>
  );
}
