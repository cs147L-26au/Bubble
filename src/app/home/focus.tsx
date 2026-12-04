// Flow 7 · Focus score detail. Real data: today's sessions, blocked-app opens (phone + Mac) and Mac tracker time.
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
  const todays = (state.signals ?? []).filter((x) => x.type === 'blocked_app_open' && new Date(x.at).toDateString() === new Date().toDateString());
  const opens = todays.filter((x) => x.value?.device !== 'mac');
  const macBlocks = todays.filter((x) => x.value?.device === 'mac');
  const apps = [...new Set(opens.map((x) => appName(String(x.value?.app ?? ''))))].filter(Boolean);
  const sites = [...new Set(macBlocks.map((x) => String(x.value?.app ?? '')))].filter(Boolean);
  const hasComputer = today.productiveMinutes !== null;
  const active = (today.productiveMinutes ?? 0) + (today.distractingMinutes ?? 0);
  return (
    <Screen>
      <DetailHeader title="Focus score" />
      <ScoreHero icon="target" value={today.focus} tag={today.focus >= 70 ? 'GOOD' : today.focus >= 40 ? 'OKAY' : 'LOW'} text={`${hasComputer ? 'Your focus sessions plus how much of your computer time goes to work.' : 'Time you spend in focus blocks without opening blocked apps.'} ${diff >= 0 ? 'Up' : 'Down'} ${Math.abs(diff)} from yesterday.`} />
      <Text style={[type.h2, { marginBottom: 10 }]}>Today</Text>
      <Group>
        <Row label="Focused" right={<B>{`${formatDuration(today.focusedMinutes)} of ${formatDuration(goal)}`}</B>} />
        <Row label="Longest stretch" right={<B>{formatDuration(today.longestStretchMinutes)}</B>} />
        <Row label="Opened blocked apps" right={<B>{opens.length ? `${apps.join(', ') || 'Blocked apps'} \u00d7${opens.length}` : 'None'}</B>} />
      </Group>
      {hasComputer ? (
        <>
          <Text style={[type.h2, { marginBottom: 10, marginTop: 18 }]}>On your computer</Text>
          <Group>
            <Row label="Productive" right={<B>{formatDuration(today.productiveMinutes ?? 0)}</B>} />
            <Row label="Distracting" right={<B>{formatDuration(today.distractingMinutes ?? 0)}</B>} />
            <Row label="Work share" sub="Counts once you have 15+ active minutes" right={<B>{active ? `${Math.round(((today.productiveMinutes ?? 0) / active) * 100)}%` : '—'}</B>} />
            <Row label="Closed during focus" right={<B>{macBlocks.length ? `${sites.slice(0, 2).join(', ')}${sites.length > 2 ? '…' : ''} \u00d7${macBlocks.length}` : 'None'}</B>} />
          </Group>
        </>
      ) : null}
      <BarCard title="Last 7 days" unit="points" values={week} labels={lastDays(7)} valueLabel={`${today.focus}`} />
    </Screen>
  );
}
