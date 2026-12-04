// Step 2 · Set your focus hours: connect a calendar (recommended) or pick your own
// weekly blocks. Both routes end up on the same blocking-times state.
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Badge, Button, IconName, Screen, StepHeader, Title, useInSettings } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { colors, font, radius, type } from '../../theme';

export default function Hours() {
  const router = useRouter();
  const inSettings = useInSettings();
  const { state } = useBubble();
  const base = inSettings ? '/settings' : '/(onboarding)';
  return (
    <Screen footer={inSettings ? undefined : <Button label="Skip for Now" kind="text" onPress={() => router.push('/(onboarding)/apps')} />}>
      <StepHeader step={inSettings ? undefined : 2} />
      <Title title="Set your focus hours" highlight="focus" subtitle="How would you like to set them?" />
      <Choice
        icon="calendar"
        tag="Recommended"
        title={inSettings ? (state.settings.useCalendar ? 'Manage calendars' : 'Connect your calendar') : 'Connect my calendar'}
        sub="bubble plans focus time around your events"
        yellow
        onPress={() => router.push(`${base}/calendar` as never)}
      />
      <Choice
        icon="clock"
        title="Set hours myself"
        sub="Pick your own weekly focus blocks"
        onPress={() => router.push(`${base}/schedule` as never)}
      />
      <Text style={[type.small, { marginTop: 4 }]}>You can fine-tune your hours after connecting.</Text>
    </Screen>
  );
}

/** One of the two C2 cards: icon left, copy middle, arrow right. */
function Choice({ icon, title, sub, tag, yellow, onPress }: { icon: IconName; title: string; sub: string; tag?: string; yellow?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${sub}`}
      style={({ pressed }) => [st.card, { backgroundColor: yellow ? colors.butter : colors.card, opacity: pressed ? 0.85 : 1 }]}
    >
      <Badge icon={icon} size={40} bg={yellow ? colors.white : colors.butterDeep} />
      <View style={{ flex: 1 }}>
        {tag ? (
          <View style={st.tag}>
            <Text style={st.tagText}>{tag}</Text>
          </View>
        ) : null}
        <Text style={st.title}>{title}</Text>
        <Text style={type.small}>{sub}</Text>
      </View>
      <View style={st.arrow}>
        <Feather name="arrow-up-right" size={16} color={colors.ink} />
      </View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: radius.md, padding: 16, marginBottom: 16, minHeight: 130 },
  tag: { alignSelf: 'flex-start', backgroundColor: colors.white, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, marginBottom: 6 },
  tagText: { fontFamily: font.semibold, fontSize: 11, color: colors.ink },
  title: { fontFamily: font.semibold, fontSize: 17, lineHeight: 22, color: colors.ink },
  arrow: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
});
