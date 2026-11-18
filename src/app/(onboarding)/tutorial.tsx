// Step 4 · Learn your duck's healthy habits. Six short cards, then "You're ready to focus".
// Uses the user's real scores so the tutorial matches Home (HE #40).
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Duck from '../../components/Duck';
import { WeekDots } from '../../components/Score';
import { Badge, Bubbles, Button, Chevron, DuckCard, Group, IconName, Pill, Row, Screen, StepHeader, Title } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { contactName } from '../../data/sampleData';
import { colors, font, radius, type } from '../../theme';


export default function Tutorial() {
  const router = useRouter();
  const { state, health, actions } = useBubble();
  const [i, setI] = useState(0);
  const people = state.settings.allowedContactIds.map(contactName).join(', ') || 'No one yet';

  const finish = () => {
    actions.completeOnboarding();
    router.replace('/(tabs)');
  };

  const cards = [
    <>
      <Title title="Meet your duck" highlight="duck" subtitle="Your duck reflects your habits. Small steps count, and every day is a fresh start." />
      <DuckCard height={230} size={140} />
    </>,
    <>
      <Title title="A healthy balance" highlight="balance" subtitle="Health combines focus, rest, and consistency. It's about balance, not working more." />
      <View style={st.yellow}>
        <Bubbles />
        <Duck size={90} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 }}>
          <Mini icon="target" value={health.focus} label="Focus" />
          <Text style={st.plus}>+</Text>
          <Mini icon="moon" value={health.rest} label="Rest" />
          <Text style={st.plus}>+</Text>
          <Mini icon="zap" value={health.streakDays} label="Streak" />
        </View>
      </View>
      <Pill>Health = focus + rest + consistency</Pill>
    </>,
    <>
      <Title title="Focus, one step at a time" highlight="time" subtitle="Your focus score reflects time away from distracting apps." />
      <ScoreCard icon="target" value={health.focus} label="Focus score" />
      <Pill>Focus at your pace. Quality over quantity.</Pill>
    </>,
    <>
      <Title title="Rest is productive, too" highlight="productive," subtitle="Your rest score celebrates breaks and downtime." />
      <ScoreCard icon="moon" value={health.rest} label="Rest score" />
      <Pill>Take breaks. Recharge without guilt.</Pill>
    </>,
    <>
      <Title title="Build a gentle streak" highlight="streak" subtitle="Consistent, balanced days build your streak. Missing a day is okay—just begin again." />
      <View style={[st.yellow, { alignItems: 'stretch', padding: 16 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          <Badge icon="zap" size={26} bg={colors.white} />
          <Text style={type.stat}>{health.streakDays}</Text>
          <Text style={type.small}>day streak</Text>
        </View>
        <WeekDots done={Math.min(6, health.streakDays)} />
      </View>
      <Pill>A fresh start is always available.</Pill>
    </>,
    <>
      <Title title="Make Bubble work for you" highlight="you" subtitle="Manage apps, schedules, and exceptions in Settings." />
      <Group>
        <Row left={<Badge icon="grid" size={28} />} label="Change blocked apps" right={<Chevron />} />
        <Row left={<Badge icon="clock" size={28} />} label="Change blocking times" right={<Chevron />} />
        <Row left={<Badge icon="user" size={28} />} label="Allow notifications from" sub={people} right={<Chevron />} />
        <Row left={<Badge icon="home" size={28} />} label="Duck & device" right={<Chevron />} />
      </Group>
    </>,
  ];

  if (i === cards.length) {
    return (
      <Screen
        footer={
          <>
            <Button label="Go to Home" onPress={finish} />
            <Button label="Replay Tutorial" kind="secondary" onPress={() => setI(0)} />
          </>
        }
      >
        <StepHeader onBack={() => setI(i - 1)} />
        <Title title="You're ready to focus" highlight="focus" subtitle="Your preferences are saved. Make room for the things that matter." />
        <DuckCard height={260} size={150} say="Ready when you are!" />
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        <>
          <Button label="Next" onPress={() => setI(i + 1)} />
          <Button label="Skip tutorial" kind="text" onPress={() => setI(cards.length)} />
        </>
      }
    >
      <StepHeader step={4} onBack={i > 0 ? () => setI(i - 1) : undefined} />
      {cards[i]}
    </Screen>
  );
}

function Mini({ icon, value, label }: { icon: IconName; value: number; label: string }) {
  return (
    <View style={st.mini}>
      <Badge icon={icon} size={22} />
      <Text style={[type.h2, { marginTop: 6 }]}>{value}</Text>
      <Text style={[type.small, { fontSize: 11 }]}>{label}</Text>
    </View>
  );
}

function ScoreCard({ icon, value, label }: { icon: IconName; value: number; label: string }) {
  return (
    <View style={[st.yellow, { flexDirection: 'row', justifyContent: 'space-between', padding: 18, height: 150 }]}>
      <View>
        <Badge icon={icon} size={28} bg={colors.white} />
        <Text style={[type.stat, { fontSize: 40, lineHeight: 46, marginTop: 12 }]}>{value}</Text>
        <Text style={type.small}>{label}</Text>
      </View>
      <Duck size={95} />
    </View>
  );
}

const st = StyleSheet.create({
  yellow: { backgroundColor: colors.butter, borderRadius: radius.lg, padding: 14, alignItems: 'center', marginBottom: 14, overflow: 'hidden' },
  mini: { width: 86, backgroundColor: colors.white, borderRadius: radius.sm, padding: 10 },
  plus: { fontFamily: font.medium, fontSize: 16, color: colors.ink },
});
