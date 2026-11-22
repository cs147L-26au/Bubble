// Flow 7 · Focus score detail. Real data: today's sessions and blocked-app opens.
import { Text } from 'react-native';
import { BarCard, lastDays } from '../../components/Charts';
import { B, ScoreHero } from '../../components/Score';
import { DetailHeader, Group, Row, Screen } from '../../components/ui';
import { dailyFocus, useBubble } from '../../data/BubbleStore';
import { formatDuration } from '../../data/format';
import { appName } from '../../data/sampleData';
import { DayOfWeek } from '../../data/types';
import { type } from '../../theme';

export default function Focus() {
  const { state, today, yesterday } = useBubble();
  const week = dailyFocus(state.sessions, 7);
  const diff = today.focus - yesterday.focus;
  // Today's goal = the focus blocks scheduled today (2h if none are set).
  const dow = new Date().getDay() as DayOfWeek;
  const planned = state.settings.focusBlocks
    .filter((b) => b.days.includes(dow))
    .reduce((n, b) => n + ((b.endMinute - b.startMinute + 1440) % 1440), 0);
  const goal = planned || 120;
  const opens = (state.signals ?? []).filter((x) => x.type === 'blocked_app_open' && new Date(x.at).toDateString() === new Date().toDateString());
  const apps = [...new Set(opens.map((x) => appName(String(x.value?.app ?? ''))))].filter(Boolean);
  return (
    <Screen>
      <DetailHeader title="Focus score" />
      <ScoreHero icon="target" value={today.focus} tag={today.focus >= 70 ? 'GOOD' : today.focus >= 40 ? 'OKAY' : 'LOW'} text={`Time you spend in focus blocks without opening blocked apps. ${diff >= 0 ? 'Up' : 'Down'} ${Math.abs(diff)} from yesterday.`} />
      <Text style={[type.h2, { marginBottom: 10 }]}>Today</Text>
      <Group>
        <Row label="Focused" right={<B>{`${formatDuration(today.focusedMinutes)} of ${formatDuration(goal)}`}</B>} />
        <Row label="Longest stretch" right={<B>{formatDuration(today.longestStretchMinutes)}</B>} />
        <Row label="Opened blocked apps" right={<B>{opens.length ? `${apps.join(', ') || 'Blocked apps'} \u00d7${opens.length}` : 'None'}</B>} />
      </Group>
      <BarCard title="Last 7 days" values={week} labels={lastDays(7)} valueLabel={`${today.focus}`} />
    </Screen>
  );
}
