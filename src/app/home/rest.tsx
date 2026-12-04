// Flow 7 · Rest score detail. Sleep, screen breaks and late phone use come from the physical duck:
// the phone resting on the duck (phone_docked / phone_undocked signals in Supabase).
import { useRouter } from 'expo-router';
import { Text } from 'react-native';
import { BarCard, lastDays } from '../../components/Charts';
import { B, ScoreHero } from '../../components/Score';
import { Chevron, DetailHeader, Group, Note, Row, Screen } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { BREAK_GOAL } from '../../data/duckHealth';
import { formatDuration } from '../../data/format';
import { type } from '../../theme';

export default function Rest() {
  const router = useRouter();
  const { today, yesterday, history } = useBubble();
  const diff = today.rest - yesterday.rest;
  const week = history(7).map((h) => h.rest);
  const noDuck = today.sleepMinutes === null;
  return (
    <Screen>
      <DetailHeader title="Rest score" />
      <ScoreHero icon="moon" value={today.rest} tag={today.rest >= 80 ? 'GREAT' : today.rest >= 50 ? 'OKAY' : 'LOW'} text={`Sleep and real breaks away from your screen. ${diff >= 0 ? 'Up' : 'Down'} ${Math.abs(diff)} from yesterday.`} />
      <Text style={[type.h2, { marginBottom: 10 }]}>Today</Text>
      {noDuck ? (
        <>
          <Note icon="moon">Rest your phone on your duck at night and during breaks. Your duck tracks sleep and screen breaks for this score.</Note>
          <Group>
            <Row label="Set up your duck" right={<Chevron />} onPress={() => router.push('/settings/duck')} />
          </Group>
        </>
      ) : (
        <Group>
          <Row label="Slept" right={<B>{formatDuration(today.sleepMinutes ?? 0)}</B>} />
          <Row label="Breaks away from screens" right={<B>{`${today.breaks ?? 0} of ${BREAK_GOAL}`}</B>} />
          <Row label="Phone after midnight" right={<B>{formatDuration(today.latePhoneMinutes ?? 0)}</B>} />
        </Group>
      )}
      <BarCard title="Last 7 days" unit="points" values={week} labels={lastDays(7)} valueLabel={`${today.rest}`} />
    </Screen>
  );
}
