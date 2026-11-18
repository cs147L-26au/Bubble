// Flow 7 · Rest score detail. Sleep and breaks are Wizard of Oz for the prototype.
import { Text } from 'react-native';
import { BarCard, lastDays } from '../../components/Charts';
import { DetailHeader, Group, Row, Screen } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { type } from '../../theme';
import { B, ScoreHero } from '../../components/Score';

export default function Rest() {
  const { health, healthYesterday } = useBubble();
  const diff = health.rest - healthYesterday.rest;
  const week = [78, 82, 80, 76, 84, 80, health.rest];
  return (
    <Screen>
      <DetailHeader title="Rest score" />
      <ScoreHero icon="moon" value={health.rest} tag={health.rest >= 80 ? 'GREAT' : health.rest >= 50 ? 'OKAY' : 'LOW'} text={`Sleep and real breaks away from your screen. ${diff >= 0 ? 'Up' : 'Down'} ${Math.abs(diff)} from yesterday.`} />
      <Text style={[type.h2, { marginBottom: 10 }]}>Today</Text>
      <Group>
        <Row label="Slept" right={<B>7h 30m</B>} />
        <Row label="Breaks away from screens" right={<B>4</B>} />
        <Row label="Phone after midnight" right={<B>12m</B>} />
      </Group>
      <BarCard title="Last 7 days" values={week} labels={lastDays(7)} valueLabel={`${health.rest}`} />
    </Screen>
  );
}
