// Step 4 · Learn your duck. Seven short cards (1/7 … 7/7), then "You're ready to focus".
// The cards reuse the Home duck-health card and 2x2 tiles with the user's real numbers,
// so what the tutorial teaches is exactly what Home shows (HE #40).
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Duck from '../../components/Duck';
import { Badge, Bubbles, Button, Coin, IconName, RoundButton, Screen, Title } from '../../components/ui';
import { dailyFocus, focusedMinutesToday, useBubble } from '../../data/BubbleStore';
import { formatDuration } from '../../data/format';
import { appName } from '../../data/sampleData';
import { colors, font, radius, type } from '../../theme';

const CARD_COUNT = 7;

export default function Tutorial() {
  const router = useRouter();
  const { state, health, actions } = useBubble();
  const [i, setI] = useState(0);

  const finish = () => {
    actions.completeOnboarding();
    router.replace('/(tabs)');
  };

  const today = focusedMinutesToday(state.sessions);
  const week = dailyFocus(state.sessions, 14);
  const thisWeek = week.slice(7).reduce((a, b) => a + b, 0);
  const lastWeek = week.slice(0, 7).reduce((a, b) => a + b, 0);
  const change = lastWeek ? Math.round(((thisWeek - lastWeek) / lastWeek) * 100) : 0;
  const maxDay = Math.max(1, ...week.slice(7));
  const streakUnit = health.streakDays === 1 ? 'day' : 'days';

  const firstBlocked = state.settings.blockedAppIds[0];
  const say =
    health.mood === 'healthy'
      ? today > 0
        ? `Quack! ${formatDuration(today)} of focus today.`
        : 'Quack! Ready when you are.'
      : health.mood === 'okay'
        ? '20 more minutes of focus would perk me up.'
        : firstBlocked
          ? `Too much ${appName(firstBlocked)} yesterday… I feel low.`
          : 'I feel low. A short focus block would help.';

  const { blockedAppIds, allowedContactIds, focusBlocks } = state.settings;
  const weeklyMinutes = focusBlocks.reduce((sum, b) => sum + Math.max(0, b.endMinute - b.startMinute) * b.days.length, 0);
  const apps = blockedAppIds.length;
  const hours = Math.round(weeklyMinutes / 60);
  const people = allowedContactIds.length;
  const battery = state.device?.battery ?? null;

  type Lit = 'focus' | 'rest' | 'streak' | 'coins';
  const scoreGrid = (lit: Lit) => (
    <View style={st.grid}>
      <Tile icon="target" label="Focus" value={health.focus} unit="/100" lit={lit === 'focus'} />
      <Tile icon="moon" label="Rest" value={health.rest} unit="/100" lit={lit === 'rest'} />
      <Tile icon="zap" label="Streak" value={health.streakDays} unit={streakUnit} lit={lit === 'streak'} />
      {lit === 'coins' ? (
        <Tile coin label="Coins" value={state.duck.coins} unit={state.duck.coins === 1 ? 'coin' : 'coins'} lit />
      ) : (
        <Tile icon="bar-chart-2" label="This week" lit={false} a11y={`This week: ${change >= 0 ? '+' : ''}${change}% ${change >= 0 ? 'more' : 'less'} focus`}>
          <Text style={[type.stat, { fontSize: 24, lineHeight: 28 }]}>{`${change >= 0 ? '+' : ''}${change}%`}</Text>
          <Text style={[type.small, { fontSize: 11, marginBottom: 4 }]}>{change >= 0 ? 'more focus' : 'less focus'}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 22 }}>
            {week.slice(7).map((m, k) => (
              <View key={k} style={{ width: 6, height: Math.max(5, (m / maxDay) * 22), borderRadius: 3, backgroundColor: m ? colors.indigo : 'transparent', borderWidth: m ? 0 : 1, borderColor: colors.inkMuted }} />
            ))}
          </View>
        </Tile>
      )}
    </View>
  );

  const cards = [
    // E1 · Meet your duck
    <View key="e1" style={st.fill}>
      <Title centered title="Meet your duck" highlight="duck" subtitle="Your duck reflects your habits. Small steps count, and every day is a fresh start." />
      <View style={st.center}>
        <Duck size={170} />
      </View>
    </View>,
    // E2 · A healthy balance
    <View key="e2">
      <Title title="A healthy balance" highlight="balance" subtitle="Health combines focus, rest, and consistency. It’s about balance, not working more." />
      <View style={st.hero} accessible accessibilityLabel={`Duck health ${health.score} out of 100, ${health.mood}. ${say}`}>
        <Bubbles />
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Feather name="heart" size={14} color={colors.ink} />
            <Text style={[type.label, { fontSize: 13 }]}>Duck health</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: 6 }}>
            <Text style={type.bigStat}>{health.score}</Text>
            <Text style={[type.small, { marginBottom: 12, marginLeft: 4 }]}>/100</Text>
          </View>
          <View style={st.moodTag}>
            <Text style={[type.caption, { color: colors.ink, letterSpacing: 1.2, fontFamily: font.semibold }]}>{health.mood.toUpperCase()}</Text>
          </View>
        </View>
        <View style={{ alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <View style={st.speech}>
            <Text style={[type.small, { color: colors.ink }]}>{say}</Text>
          </View>
          <Duck look={health.mood} size={105} />
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 22 }}>
        <Tile small icon="target" label="Focus" value={health.focus} unit="/100" />
        <Tile small icon="moon" label="Rest" value={health.rest} unit="/100" />
        <Tile small icon="zap" label="Streak" value={health.streakDays} unit={streakUnit} />
      </View>
      <Caption>Health = focus + rest + consistency</Caption>
    </View>,
    // E3 · Focus
    <View key="e3">
      <Title title="Focus, one step at a time" highlight="time" subtitle="Your focus score reflects time away from distracting apps." />
      {scoreGrid('focus')}
      <Caption>Focus at your pace. Quality over quantity.</Caption>
    </View>,
    // E4 · Rest
    <View key="e4">
      <Title title="Rest is productive, too" highlight="productive," subtitle="Your rest score celebrates breaks and downtime." />
      {scoreGrid('rest')}
      <Caption>Take breaks. Recharge without guilt.</Caption>
    </View>,
    // E5 · Streak
    <View key="e5">
      <Title title="Build a gentle streak" highlight="streak" subtitle="Consistent, balanced days build your streak. Missing a day is okay—just begin again." />
      {scoreGrid('streak')}
      <Caption>A fresh start is always available.</Caption>
    </View>,
    // E6 · Coins
    <View key="e6">
      <Title title="Treat your duck" highlight="Treat" subtitle="Focusing well earns you coins. Spend them on hats, outfits, and backgrounds for your duck." />
      {scoreGrid('coins')}
      <Caption>Rewards are just for fun. Focus comes first.</Caption>
    </View>,
    // E7 · Settings preview
    <View key="e7">
      <Title title="Make bubble work for you" highlight="you" subtitle="Manage apps, schedules, and exceptions in Settings." />
      <View style={st.grid}>
        <Tile icon="grid" label="Blocked apps" value={apps} unit={apps === 1 ? 'app' : 'apps'} />
        <Tile icon="clock" label="Focus hours" value={hours} unit="hrs/wk" />
        <Tile icon="user" label="Exceptions" value={people} unit={people === 1 ? 'person' : 'people'} />
        <Tile icon="cloud" label="Duck & device" value={battery ?? undefined} unit={battery === null ? 'Not paired' : '%'} a11y={`Duck & device: ${battery === null ? 'no duck paired' : `${battery} %`}`} />
      </View>
    </View>,
  ];

  if (i === CARD_COUNT) {
    return (
      <Screen
        style={{ flexGrow: 1 }}
        footer={
          <>
            <Button label="Go to Home" onPress={finish} />
            <Button label="Replay Tutorial" kind="secondary" wide onPress={() => setI(0)} />
            <Button label="Restart Onboarding" kind="text" onPress={() => router.replace('/(onboarding)/start')} />
          </>
        }
      >
        <View style={st.header}>
          <RoundButton icon="chevron-left" label="Back" onPress={() => setI(CARD_COUNT - 1)} />
        </View>
        <View style={st.fill}>
          <Title centered title="You’re ready to focus" highlight="focus" subtitle="Your preferences are saved. Make room for the things that matter." />
          <View style={st.center}>
            <View style={[st.speech, { maxWidth: undefined, marginBottom: 14 }]} accessibilityLiveRegion="polite">
              <Text style={[type.small, { color: colors.ink }]}>Ready when you are!</Text>
            </View>
            <Duck size={150} />
          </View>
        </View>
      </Screen>
    );
  }

  const last = i === CARD_COUNT - 1;
  return (
    <Screen
      style={{ flexGrow: 1 }}
      footer={
        last ? (
          <Button label="Finish Tutorial" onPress={() => setI(CARD_COUNT)} />
        ) : (
          <>
            <Button label="Next" onPress={() => setI(i + 1)} />
            <Button label="Skip Tutorial" kind="text" onPress={() => setI(CARD_COUNT)} />
          </>
        )
      }
    >
      <View style={st.header}>
        <RoundButton icon="chevron-left" label="Back" onPress={i > 0 ? () => setI(i - 1) : () => router.back()} />
        <View style={st.progress} accessibilityLabel={`Card ${i + 1} of ${CARD_COUNT}`}>
          {Array.from({ length: CARD_COUNT }, (_, k) => (
            <View key={k} style={[st.bar, k <= i && { backgroundColor: colors.ink }]} />
          ))}
          <Text style={[type.small, { fontSize: 11, marginLeft: 6 }]}>
            {i + 1}/{CARD_COUNT}
          </Text>
        </View>
      </View>
      {cards[i]}
    </Screen>
  );
}

/** Bold centred takeaway line under a card's tiles. */
function Caption({ children }: { children: string }) {
  return <Text style={[type.label, { fontFamily: font.semibold, fontSize: 14, textAlign: 'center' }]}>{children}</Text>;
}

/**
 * A Home score tile, shown for illustration only (not pressable).
 * `lit` = true makes it butter; `lit` = false fades it so the lit tile stands out.
 * `small` is the arrow-less three-across version on "A healthy balance".
 */
function Tile({
  icon,
  coin,
  label,
  value,
  unit,
  lit,
  small,
  a11y,
  children,
}: {
  icon?: IconName;
  coin?: boolean;
  label: string;
  value?: number;
  unit?: string;
  lit?: boolean;
  small?: boolean;
  a11y?: string;
  children?: React.ReactNode;
}) {
  return (
    <View
      accessible
      accessibilityLabel={a11y ?? `${label}: ${value} ${unit}`}
      style={[small ? st.tileSmall : st.tile, lit && { backgroundColor: colors.butter }, lit === false && { opacity: 0.4 }]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {coin ? <Coin size={28} /> : <Badge icon={icon} size={28} />}
        <Text style={[type.label, { fontFamily: font.semibold, flexShrink: 1 }]} numberOfLines={1}>
          {label}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View style={{ flexShrink: 1 }}>
          {children ?? (
            <Text style={type.stat}>
              {value}
              <Text style={[type.small, { fontSize: 12 }]}> {unit}</Text>
            </Text>
          )}
        </View>
        {small ? null : (
          <View style={st.arrow}>
            <Feather name="arrow-up-right" size={15} color={colors.ink} />
          </View>
        )}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  fill: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 24 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 18, minHeight: 44 },
  progress: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: 14 },
  bar: { flex: 1, height: 3, borderRadius: 2, backgroundColor: colors.line },
  hero: { flexDirection: 'row', backgroundColor: colors.butter, borderRadius: radius.lg, padding: 18, height: 236, marginBottom: 14, overflow: 'hidden' },
  moodTag: { alignSelf: 'flex-start', backgroundColor: colors.white, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, marginTop: 4 },
  speech: { maxWidth: 160, backgroundColor: colors.white, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12, marginBottom: 22 },
  tile: { width: '48.5%', height: 128, backgroundColor: colors.card, borderRadius: radius.md, padding: 14, justifyContent: 'space-between' },
  tileSmall: { flex: 1, height: 128, backgroundColor: colors.card, borderRadius: radius.md, padding: 14, justifyContent: 'space-between' },
  arrow: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
});
