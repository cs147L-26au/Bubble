// TODO (Task 2): full Settings. For now: a summary of what onboarding saved,
// plus a reset for usability testing.
import { useRouter } from 'expo-router';
import { Alert, Text, View } from 'react-native';
import Placeholder from '../../components/Placeholder';
import { Button } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { formatDays, formatMinute } from '../../data/format';
import { APPS, CONTACTS } from '../../data/sampleData';
import { type } from '../../theme';

export default function Settings() {
  const router = useRouter();
  const { state, actions } = useBubble();
  const s = state.settings;
  const names = (ids: string[], list: { id: string; name: string }[]) =>
    ids.map((id) => list.find((x) => x.id === id)?.name).filter(Boolean).join(', ') || 'None';

  const reset = () =>
    Alert.alert('Start over?', 'This clears your account and settings on this phone so you can run onboarding again.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Start over',
        style: 'destructive',
        onPress: async () => {
          await actions.resetAll();
          router.replace('/(onboarding)/welcome');
        },
      },
    ]);

  return (
    <Placeholder title="Settings" note="Full settings are coming. Here's what you set up:" look="okay">
      <Row label="Blocked apps" value={names(s.blockedAppIds, APPS)} />
      <Row
        label="Focus hours"
        value={
          s.useCalendar
            ? 'From your calendar'
            : s.focusBlocks.map((b) => `${formatDays(b.days)} ${formatMinute(b.startMinute)}–${formatMinute(b.endMinute)}`).join('\n') || 'Not set'
        }
      />
      <Row label="People who can reach you" value={names(s.allowedContactIds, CONTACTS)} />
      <Row label="Apps that get through" value={names(s.allowedAppIds, APPS)} />
      <Row label="Duck" value={state.duck.connection === 'paired' ? 'Connected' : 'Not paired'} />
      <View style={{ marginTop: 12 }}>
        <Button label="Start over (testing)" kind="danger" onPress={reset} />
      </View>
    </Placeholder>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={type.caption}>{label}</Text>
      <Text style={type.label}>{value}</Text>
    </View>
  );
}
