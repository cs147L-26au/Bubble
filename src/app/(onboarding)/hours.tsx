// Step 2 · Make time for focus: two equal choices (HE #6, #8).
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Badge, IconName, Screen, StepHeader, Title, useInSettings } from '../../components/ui';
import { colors, font, radius, type } from '../../theme';

export default function Hours() {
  const router = useRouter();
  const inSettings = useInSettings();
  const base = inSettings ? '/settings' : '/(onboarding)';
  return (
    <Screen>
      <StepHeader step={inSettings ? undefined : 2} />
      <Title title="Make time for focus" highlight="focus" subtitle="Use a weekly schedule, your calendar, or both." />
      <Choice icon="clock" title="Set Manual Hours" sub="Pick your own weekly focus blocks" yellow onPress={() => router.push(`${base}/schedule` as never)} />
      <Choice icon="calendar" title="Connect Calendar" sub="Plan focus around your events" onPress={() => router.push(`${base}/calendar` as never)} />
      <Text style={[type.small, { marginTop: 4 }]}>You can combine calendar events with your own weekly schedule.</Text>
    </Screen>
  );
}

function Choice({ icon, title, sub, yellow, onPress }: { icon: IconName; title: string; sub: string; yellow?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}. ${sub}`} style={({ pressed }) => [st.card, { backgroundColor: yellow ? colors.butter : colors.card, opacity: pressed ? 0.85 : 1 }]}>
      <View style={st.top}>
        <Badge icon={icon} size={30} bg={yellow ? colors.butterDeep : colors.white} />
        <View style={st.arrow}>
          <Feather name="arrow-up-right" size={16} color={colors.ink} />
        </View>
      </View>
      <Text style={{ fontFamily: font.semibold, fontSize: 16, color: colors.ink, marginTop: 18 }}>{title}</Text>
      <Text style={type.small}>{sub}</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  card: { borderRadius: radius.md, padding: 16, marginBottom: 12, minHeight: 130 },
  top: { flexDirection: 'row', justifyContent: 'space-between' },
  arrow: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
});
