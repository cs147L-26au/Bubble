// Flow 7 · Focus score detail.
import { Text } from 'react-native';
import { BarCard, lastDays } from '../../components/Charts';
import { B, ScoreHero } from '../../components/Score';
import { DetailHeader, Group, Row, Screen } from '../../components/ui';
import { dailyFocus, focusedMinutesToday, useBubble } from '../../data/BubbleStore';
import { formatDuration } from '../../data/format';
import { appName } from '../../data/sampleData';
import { type } from '../../theme';

export default function Focus() {
  const { state, health, healthYesterday } = useBubble();
  const today = focusedMinutesToday(state.sessions);
  const week = dailyFocus(state.sessions, 7);
  const diff = health.focus - healthYesterday.focus;
  const blocked = state.settings.blockedAppIds[0];
  return (
    <Screen>
      <DetailHeader title="Focus score" />
      <ScoreHero icon="target" value={health.focus} tag={health.focus >= 70 ? 'GOOD' : health.focus >= 40 ? 'OKAY' : 'LOW'} text={`Time you spend in focus blocks without opening blocked apps. ${diff >= 0 ? 'Up' : 'Down'} ${Math.abs(diff)} from yesterday.`} />
      <Text style={[type.h2, { marginBottom: 10 }]}>Today</Text>
      <Group>
        <Row label="Focused" right={<B>{`${formatDuration(today)} of 2h`}</B>} />
        <Row label="Longest stretch" right={<B>{formatDuration(Math.min(today, 55))}</B>} />
        <Row label="Opened blocked apps" right={<B>{blocked ? `${appName(blocked)} ×3` : 'None'}</B>} />
      </Group>
      <BarCard title="Last 7 days" values={week} labels={lastDays(7)} valueLabel={`${health.focus}`} />
    </Screen>
  );
}

