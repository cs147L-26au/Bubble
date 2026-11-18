// Flow 7 · Streak detail.
import { Text, View } from 'react-native';
import Duck from '../../components/Duck';
import { DetailHeader, Group, Row, Screen } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { colors, radius, type } from '../../theme';
import { B, ScoreHero, WeekDots } from '../../components/Score';

export default function Streak() {
  const { health } = useBubble();
  const n = health.streakDays;
  return (
    <Screen>
      <DetailHeader title="Streak" />
      <ScoreHero icon="zap" value={`${n} days`} tag={n >= 3 ? '×1.4 HEALING' : 'BUILDING'} text="Days in a row you hit your focus goal. Longer streaks help your duck heal faster." />
      <Text style={[type.h2, { marginBottom: 10 }]}>Last 7 days</Text>
      <View style={{ backgroundColor: colors.card, borderRadius: radius.md, padding: 4, marginBottom: 14 }}>
        <WeekDots done={Math.min(6, n)} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.lavender, borderRadius: radius.md, padding: 14, marginBottom: 18 }}>
        <Duck size={44} still />
        <View style={{ flex: 1 }}>
          <Text style={[type.label, { fontSize: 14 }]}>1 more day to ×1.5</Text>
          <Text style={[type.small, { fontSize: 12 }]}>Hit 7 days to unlock a new hat for your duck.</Text>
        </View>
      </View>
      <Text style={[type.h2, { marginBottom: 10 }]}>Your record</Text>
      <Group>
        <Row label="Best streak" right={<B>{`${Math.max(9, n)} days`}</B>} />
        <Row label="Goal hit this month" right={<B>22 of 29 days</B>} />
      </Group>
    </Screen>
  );
}
