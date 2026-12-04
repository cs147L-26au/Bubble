// Flow 7 · Rest score detail. Sleep, screen breaks and late phone use come from the physical duck:
// the phone resting on the duck (phone_docked / phone_undocked signals in Supabase).
// HE #48: screen breaks and sleep are separate switches. Sleep is off by default; turned on, it is scored
// against the user's own target, and only then do "Slept" and "Phone after midnight" count.
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BarCard, lastDays } from '../../components/Charts';
import { B, ScoreHero } from '../../components/Score';
import { Chevron, DetailHeader, Group, Note, Row, Screen, SectionLabel, Toggle } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { BREAK_GOAL, restOptions, SLEEP_GOAL_OPTIONS } from '../../data/duckHealth';
import { formatDuration } from '../../data/format';
import { colors, font, radius, type } from '../../theme';

/** 420 → "7h", 450 → "7.5h". */
const hours = (m: number) => `${Math.round((m / 60) * 10) / 10}h`;

export default function Rest() {
  const router = useRouter();
  const { state, actions, today, yesterday, history } = useBubble();
  const tracking = state.settings.notificationPrefs?.restTracking ?? true;
  const { sleep, sleepGoalMinutes } = restOptions(state.settings);
  const diff = today.rest - yesterday.rest;
  const week = history(7).map((h) => h.rest);
  const noDuck = today.sleepMinutes === null;
  const what = sleep && tracking ? 'Sleep and real breaks away from your screen.' : 'Real breaks away from your screen.';
  return (
    <Screen>
      <DetailHeader title="Rest score" />
      <ScoreHero icon="moon" value={today.rest} tag={today.rest >= 80 ? 'GREAT' : today.rest >= 50 ? 'OKAY' : 'LOW'} text={`${what} ${diff >= 0 ? 'Up' : 'Down'} ${Math.abs(diff)} from yesterday.`} />
      <Text style={[type.h2, { marginBottom: 10 }]}>Today</Text>
      {noDuck ? (
        <>
          <Note icon="moon">{tracking ? 'Rest your phone on your duck during breaks. Your duck tracks screen breaks for this score.' : 'Screen breaks are off, so Rest only looks at days you focused more than six hours.'}</Note>
          {tracking ? (
            <Group>
              <Row label="Set up your duck" right={<Chevron />} onPress={() => router.push('/settings/duck')} />
            </Group>
          ) : null}
        </>
      ) : (
        <Group>
          {sleep ? <Row label="Slept" right={<B>{`${formatDuration(today.sleepMinutes ?? 0)} of ${hours(sleepGoalMinutes)}`}</B>} /> : null}
          <Row label="Breaks away from screens" right={<B>{`${today.breaks ?? 0} of ${BREAK_GOAL}`}</B>} />
          {sleep ? <Row label="Phone after midnight" right={<B>{formatDuration(today.latePhoneMinutes ?? 0)}</B>} /> : null}
        </Group>
      )}
      <BarCard title="Last 7 days" unit="points" values={week} labels={lastDays(7)} valueLabel={`${today.rest}`} />

      {/* HE #48: say where sleep data comes from, and let people choose what counts. */}
      <Text style={[type.h2, { marginBottom: 10 }]}>Where this comes from</Text>
      <Note icon="info">Bubble doesn’t read Apple Health or any sleep app. Your duck only notices when your phone is resting on it: overnight counts as sleep, short rests in the day count as breaks. Nothing else about your night is recorded.</Note>
      <View style={{ height: 10 }} />
      <Group>
        <Row
          label="Screen breaks"
          sub={tracking ? 'Short rests on your duck in the day' : 'Off: Rest only looks at overworked days'}
          right={<Toggle value={tracking} label="Screen breaks" onChange={(v) => actions.setNotificationPref('restTracking', v)} />}
        />
        {tracking ? (
          <Row
            label="Count my sleep"
            sub={sleep ? 'On · overnight on your duck counts as sleep' : 'Off · overnight on your duck counts as sleep'}
            right={<Toggle value={sleep} label="Count my sleep" onChange={(v) => actions.setSleep({ track: v })} />}
          />
        ) : null}
        {tracking && sleep ? (
          <View style={st.goal}>
            <SectionLabel>MY SLEEP TARGET</SectionLabel>
            <View style={st.seg} accessibilityRole="radiogroup">
              {SLEEP_GOAL_OPTIONS.map((m) => {
                const on = m === sleepGoalMinutes;
                return (
                  <Pressable
                    key={m}
                    onPress={() => actions.setSleep({ goalMinutes: m })}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={`${hours(m)} of sleep`}
                    style={[st.chip, on && { backgroundColor: colors.ink }]}
                  >
                    <Text style={{ fontFamily: font.medium, fontSize: 13, color: on ? colors.white : colors.ink }}>{hours(m)}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}
      </Group>
    </Screen>
  );
}

const st = StyleSheet.create({
  goal: { paddingHorizontal: 14, paddingBottom: 14, paddingTop: 4 },
  seg: { flexDirection: 'row', gap: 4, backgroundColor: colors.white, borderRadius: radius.pill, padding: 4 },
  chip: { flex: 1, minHeight: 36, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
});
